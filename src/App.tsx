import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Consent, Request } from './ui/Controls'
import { Analysis, queue } from './ui/Findings'
import { Brief, Clarifications } from './ui/Review'
import type { Draft } from './ui/Review'
import { createSession } from './ui/session'
import * as reviewEngine from './review'
import type { Controller } from './ui/session'
import { Icon } from './ui/Icon'
import { completionCriteria, withCompletion } from './ui/insights'
import brand from './ui/art/brand.webp'

const stages = ['Request', 'Analysis', 'Clarifications', 'Project brief']
const icons = ['request', 'analysis', 'clarifications', 'brief'] as const

export default function App() {
  const [controller] = useState(() => createSession(reviewEngine))
  return <Workspace controller={controller} />
}

export function Workspace({ controller }: { controller: Controller }) {
  const session = useSyncExternalStore(controller.subscribe, controller.read)
  const [page, setPage] = useState(0)
  const [menu, setMenu] = useState(false)
  const [panel, setPanel] = useState<'help' | 'settings' | 'consent' | null>(null)
  const [message, setMessage] = useState('')
  const [selected, setSelected] = useState('')
  const [accepted, setAccepted] = useState(new Set<string>())
  const [drafts, setDrafts] = useState(new Map<string, Draft>())
  const toggle = useRef<HTMLButtonElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const main = useRef<HTMLElement>(null)
  const view = session?.view
  useEffect(() => {
    const valid = new Set(view ? completionCriteria(view).map(c => c.id) : [])
    setAccepted(previous => {
      const next = new Set([...previous].filter(id => valid.has(id)))
      return next.size === previous.size ? previous : next
    })
  }, [view])
  const pending = view?.mode === 'pending'
  const current = session?.local.doc.original === message
  const ready = !!session && current
  const canAssist =
    ready &&
    session.local.masked &&
    !session.sent &&
    !!globalThis.crypto?.randomUUID &&
    location.protocol !== 'file:'
  function navigate(index: number) {
    setPanel(null)
    setMenu(false)
    setPage(index)
    window.scrollTo(0, 0)
  }
  function clearControls() {
    setSelected('')
    setAccepted(new Set())
    setDrafts(new Map())
  }
  function reset() {
    if (
      (message || session) &&
      !confirm('Starting a new review clears this draft. Copy anything you want to keep.')
    )
      return
    controller.reset()
    clearControls()
    setMessage('')
    navigate(0)
    requestAnimationFrame(() =>
      document.querySelector<HTMLTextAreaElement>('.composer textarea')?.focus(),
    )
  }
  function start() {
    if (!message.trim()) return 'Paste the client’s message or try the example.'
    if (Array.from(message).length > 6000) return 'Limit the request to 6,000 characters.'
    if (
      session &&
      !current &&
      !confirm('Replace the current review? This clears its decisions and replies.')
    )
      return
    const error = controller.start(message)
    if (error) return error
    if (!current) clearControls()
    navigate(1)
  }
  function review(key?: string) {
    setSelected(key ?? (session ? queue(session)[0]?.key : '') ?? '')
    navigate(2)
  }
  function dismiss() {
    setMenu(false)
    toggle.current?.focus()
  }
  useEffect(() => () => controller.cancel(), [controller])
  useEffect(() => {
    main.current?.focus({ preventScroll: true })
  }, [page])
  useEffect(() => {
    if (menu) close.current?.focus()
    function handle(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        if (menu) dismiss()
        setPanel(null)
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [menu])
  const notice = current && (session?.feedback || view?.notice)
  const showBanner = pending || (page > 0 && (notice || (current && view?.mode === 'assisted')))
  const shortStages = ['Request', 'Analysis', 'Clarifications', 'Brief']
  return (
    <div
      className={'app stage-' + page + (menu ? ' expanded' : '')}
      onInputCapture={() => {
        if (pending) controller.cancel()
      }}
    >
      <header>
        <button
          ref={toggle}
          aria-label="Project navigation"
          aria-expanded={menu}
          onClick={() => {
            setMenu(!menu)
            setPanel(null)
          }}
        >
          <Icon name="menu" />
        </button>
        <i />
        <button className="brand" onClick={() => navigate(0)}>
          <img src={brand} alt="BriefReady" />
        </button>
        <nav className="stepper" aria-label="Workflow steps">
          {stages.map((name, index) => (
            <button
              key={name}
              aria-label={`Step ${index + 1}: ${name}`}
              aria-current={page === index ? 'step' : undefined}
              disabled={index > 0 && !ready}
              onClick={() => navigate(index)}
            >
              <span>{index + 1}</span>
              {shortStages[index]}
            </button>
          ))}
        </nav>
        <button
          className="help"
          aria-label="How it works"
          aria-expanded={panel === 'help'}
          onClick={() => setPanel(panel === 'help' ? null : 'help')}
        >
          <Icon name="help" />
          <span>How it works</span>
        </button>
        <i />
        <button
          aria-label="Settings"
          aria-expanded={panel === 'settings'}
          onClick={() => setPanel(panel === 'settings' ? null : 'settings')}
        >
          <Icon name="settings" />
        </button>
        {(panel === 'help' || panel === 'settings') && (
          <aside className="popover">
            <button aria-label="Close" onClick={() => setPanel(null)}>
              <Icon name="close" />
            </button>
            {panel === 'help' ? (
              <>
                <strong>How it works</strong>
                <p>
                  Paste a website request and analyze it locally. Select a finding to see its source.
                  Approve supported tasks, record client replies, then open Project brief to copy the
                  current brief, checklist or questions.
                </p>
              </>
            ) : (
              <>
                <strong>{view?.mode === 'assisted' ? 'Assisted review' : 'Local analysis'}</strong>
                {canAssist ? (
                  <button className="subtle" onClick={() => setPanel('consent')}>
                    Try AI assistance
                  </button>
                ) : (
                  <p>
                    {!session
                      ? 'Analyze a request to start.'
                      : !current
                        ? 'Analyze the updated request first.'
                        : location.protocol === 'file:'
                          ? 'This offline file uses local review only.'
                          : session.sent
                            ? 'AI assistance already requested.'
                            : session.local.maskNotice}
                  </p>
                )}
                <button className="subtle" onClick={reset}>
                  New review
                </button>
              </>
            )}
            <p>This draft clears on refresh. Copy it before leaving.</p>
          </aside>
        )}
      </header>
      <main
        tabIndex={-1}
        inert={menu}
        ref={main}
        onClick={() => {
          if (panel) setPanel(null)
        }}
      >
        {showBanner && (
          <div className="banner" role="status">
            {pending ? (
              <>
                <span>Local review is ready. Checking for additional details…</span>
                <button onClick={controller.cancel}>Cancel</button>
              </>
            ) : (
              notice || 'Assisted review'
            )}
          </div>
        )}
        {page === 0 && <Request value={message} change={setMessage} analyze={start} />}
        {page === 1 && session && (
          <Analysis
            session={session}
            act={controller.act}
            review={review}
            brief={() => navigate(3)}
            assist={canAssist ? () => setPanel('consent') : undefined}
          />
        )}
        {page === 2 && session && (
          <Clarifications
            session={session}
            selected={selected}
            select={setSelected}
            accepted={accepted}
            toggleCriterion={id => setAccepted(previous => {
              const next = new Set(previous)
              if (next.has(id)) next.delete(id)
              else next.add(id)
              return next
            })}
            drafts={drafts}
            update={(key, draft) => setDrafts((previous) => new Map(previous).set(key, draft))}
            act={(event) => {
              controller.act(event)
              const after = controller.read()?.view
              if (
                !view ||
                !after ||
                event.type !== 'ANSWER' ||
                after.replies.length === view.replies.length
              )
                return
              setSelected(event.key)
              setDrafts((previous) => {
                const next = new Map(previous)
                next.delete(event.key)
                for (const row of view.items) {
                  if (row.dependsOn.includes(event.key)) next.delete(row.finding.key)
                }
                return next
              })
            }}
            back={() => navigate(1)}
            brief={() => navigate(3)}
          />
        )}
        {page === 3 && view && <Brief view={withCompletion(view, accepted)} edit={() => navigate(1)} questions={() => review()} />}
      </main>
      {menu && (
        <>
          <div className="shade" onClick={dismiss} />
          <nav className="drawer" aria-label="Project">
            <button className="close" aria-label="Close menu" onClick={dismiss} ref={close}>
              <Icon name="close" />
            </button>
            <h2>{session ? 'Project review' : 'New request'}</h2>
            <p>CURRENT PROJECT</p>
            {stages.map((name, index) => (
              <button
                key={name}
                className="link"
                aria-current={page === index ? 'page' : undefined}
                disabled={index > 0 && !ready}
                onClick={() => navigate(index)}
              >
                <Icon name={icons[index]} />
                {name}
              </button>
            ))}
            {session && (
              <button className="subtle" onClick={reset}>
                New review
              </button>
            )}
            <div>
              <Icon name="shield" />
              This tab only
            </div>
          </nav>
        </>
      )}
      {panel === 'consent' && session && (
        <Consent local={session.local} controller={controller} close={() => setPanel(null)} />
      )}
    </div>
  )
}
