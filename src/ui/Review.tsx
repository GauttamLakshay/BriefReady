import { useState } from 'react'
import type { ReviewEvent, View, Decision } from '../contracts'
import type { Session } from './session'
import { Editor, Evidence, Original, queue } from './Findings'
import type { Act } from './Findings'
import { Dialog, Copy } from './Controls'
import { Icon } from './Icon'
import clarifications from './art/clarifications.webp'

type Answer = Extract<ReviewEvent, { type: 'ANSWER' }>
export type Draft = Pick<Answer, 'text' | 'choice' | 'role'>
export const blank: Draft = { text: '', choice: null, role: 'constraint' }

function Comparison() {
  const [online, setOnline] = useState(false)
  return (
    <details className="compare">
      <summary>Compare checkout options</summary>
      <p>
        A basic form collects an order and contact details. Online checkout can also require gateway
        integration, payment status and failed-payment handling.
      </p>
      <div className="toolbar">
        <button aria-pressed={!online} onClick={() => setOnline(false)}>
          Pay at pickup
        </button>
        <button aria-pressed={online} onClick={() => setOnline(true)}>
          Pay online
        </button>
      </div>
      <div className="mock">
        <b>Preview only</b>
        <p>Order summary · 1 item</p>
        {online ? (
          <>
            <p>Sample total · $12.00</p>
            <button disabled>Pay online</button>
          </>
        ) : (
          <>
            <p>Contact details · Collection time</p>
            <button disabled>Pay at pickup</button>
          </>
        )}
      </div>
    </details>
  )
}

function QuestionEditor({ finding, act, close }: { finding: Decision; act: Act; close: () => void }) {
  const [text, edit] = useState(finding.question ?? '')
  return (
    <Dialog title="Edit question" close={close}>
      <label>
        Question
        <textarea value={text} onChange={(e) => edit(e.target.value)} />
      </label>
      <button
        className="primary"
        disabled={!text.trim() || Array.from(text).length > 240}
        onClick={() => {
          act({ type: 'QUESTION_EDIT', key: finding.key, question: text })
          close()
        }}
      >
        Save question
      </button>
    </Dialog>
  )
}

export function Clarifications({
  session,
  selected,
  select,
  drafts,
  update,
  act,
  back,
  brief,
}: {
  session: Session
  selected: string
  select: (k: string) => void
  drafts: Map<string, Draft>
  update: (key: string, draft: Draft) => void
  act: Act
  back: () => void
  brief: () => void
}) {
  const [dialog, show] = useState<'original' | 'edit' | 'review' | null>(null)
  const [error, setError] = useState('')
  const { view, local } = session
  const open = queue(session)
  const other =
    view?.items
      .filter(
        (r) =>
          !view.questionKeys.includes(r.finding.key) &&
          (r.finding.key === selected || view.replies.some((reply) => reply.key === r.finding.key)),
      )
      .map((r) => r.finding) ?? []
  const topics = [...open, ...other]
  const current = topics.find((f) => f.key === selected) ?? topics[0]
  const close = () => show(null)
  function jump(key: string) {
    setError('')
    select(key)
  }
  const heading = (
    <>
      <h1>
        <img src={clarifications} alt="Clarifications" />
      </h1>
      <p>
        {view
          ? 'Review the client’s response and confirm it.'
          : 'Review questions from the local analysis. Reply saving is unavailable.'}
      </p>
    </>
  )
  if (!current)
    return (
      <section className="clarify">
        {heading}
        <p>No active questions.</p>
        <div className="toolbar">
          <button onClick={back}>Analysis</button>
          {view && <button onClick={brief}>Project brief</button>}
        </div>
      </section>
    )
  const { key, question, label } = current
  const index = topics.indexOf(current)
  const answered = view?.replies.filter((r) => r.key === key) ?? []
  const previous = answered.at(-1)
  const draft = drafts.get(key) ?? blank
  const length = Array.from(draft.text).length
  const next = topics[(index + 1) % topics.length]
  function save() {
    if (!view) return
    if (!draft.text.trim() || length > 1200) {
      setError('Enter the client’s reply in 1–1,200 characters.')
      return
    }
    if (key === 'payment' && !draft.choice) {
      setError('Choose the payment method that matches this reply.')
      return
    }
    if (
      (previous || current.status === 'Confirmed') &&
      !confirm(
        'Replace the current decision? Related approvals may change. Earlier evidence will remain in the history.',
      )
    )
      return
    act({
      type: 'ANSWER',
      key,
      text: draft.text,
      choice: key === 'payment' ? draft.choice : null,
      role: draft.role,
      replaces: previous?.id ?? null,
    })
    setError('')
  }
  return (
    <section className="clarify">
      {heading}
      <div className="review">
        <div className="topics">
          {topics.map((f) => (
            <button key={f.key} aria-pressed={key === f.key} onClick={() => jump(f.key)}>
              <span>{f.status === 'Confirmed' && key !== f.key && <Icon name="check" />}</span>
              {f.label}
              <small>
                {key === f.key ? 'Selected' : f.status === 'Confirmed' ? 'Answered' : 'Open'}
              </small>
            </button>
          ))}
        </div>
        <div className="pager">
          <button disabled={!index} onClick={() => jump(topics[index - 1].key)}>
            Previous
          </button>
          {index + 1} / {topics.length}
          <button disabled={index === topics.length - 1} onClick={() => jump(next.key)}>
            Next
          </button>
        </div>
        <article className="reply paper">
          <h2>{question || label}</h2>
          <div className="toolbar">
            {question && <Copy key={key} label="Copy question" text={question} />}
            <button onClick={() => show('original')}>View original request</button>
            {view && <button onClick={() => show('review')}>Edit finding</button>}
          </div>
          <div className="context">
            <p>
              {current.status} · {label}
            </p>
          </div>
          {current.sourceIds.length > 0 && <Evidence session={session} finding={current} />}
          {view && question && (
            <div className="toolbar">
              <button onClick={() => show('edit')}>Edit question</button>
              {(['up', 'down'] as const).map((direction) => (
                <button
                  key={direction}
                  disabled={direction === 'up' ? index === 0 : index >= open.length - 1}
                  onClick={() => act({ type: 'MOVE', key, direction })}
                >
                  Move {direction}
                </button>
              ))}
            </div>
          )}
          {view?.showComparison && key === 'payment' && <Comparison />}
          {view && (
            <>
              <label htmlFor="reply">{previous ? 'Replace reply' : 'Client reply'}</label>
              <textarea
                id="reply"
                value={draft.text}
                onChange={(e) => {
                  setError('')
                  update(key, { ...draft, text: e.target.value })
                }}
              />
              <div className="toolbar">
                {key === 'payment' && (
                  <label>
                    Payment method
                    <select
                      value={draft.choice ?? ''}
                      onChange={(e) =>
                        update(key, { ...draft, choice: (e.target.value || null) as Draft['choice'] })
                      }
                    >
                      <option value="">Select method</option>
                      <option value="online">Online</option>
                      <option value="pickup">At pickup</option>
                      <option value="both">Both</option>
                      <option value="other">Other</option>
                      <option value="open">Still open</option>
                    </select>
                  </label>
                )}
                <label>
                  Decision
                  <select
                    value={draft.role}
                    onChange={(e) => update(key, { ...draft, role: e.target.value as Draft['role'] })}
                  >
                    <option value="constraint">Constraint</option>
                    <option value="task">Task</option>
                    <option value="excluded">Excluded</option>
                    <option value="later">Later</option>
                    <option value="open">Unclear</option>
                  </select>
                </label>
                <span>{length} / 1,200</span>
              </div>
              {error && <p role="alert">{error}</p>}
              <div className="actions">
                <button onClick={() => (topics.length > 1 ? jump(next.key) : back())}>Keep open</button>
                <button className="primary" onClick={save}>
                  {previous ? 'Replace reply' : 'Confirm reply'}
                  <Icon name="arrow" />
                </button>
              </div>
            </>
          )}
          <div className="toolbar">
            <button onClick={back}>Analysis</button>
            <Copy
              label={'Copy questions (' + open.length + ')'}
              text={view ? view.copy.questions : open.map((f) => f.question).join('\n')}
            />
            {view && (
              <button onClick={brief}>
                Project brief
                <Icon name="arrow" />
              </button>
            )}
          </div>
        </article>
      </div>
      {dialog === 'original' && (
        <Dialog title="Client message" close={close}>
          <Original doc={local.doc} ids={current.sourceIds} />
        </Dialog>
      )}
      {dialog === 'edit' && <QuestionEditor finding={current} act={act} close={close} />}
      {dialog === 'review' && view && (
        <Editor
          view={view}
          row={view.items.find((r) => r.finding.key === key)}
          act={act}
          close={close}
        />
      )}
    </section>
  )
}

export function Brief({
  view,
  edit,
  questions,
}: {
  view: View
  edit: () => void
  questions: () => void
}) {
  const [active, setActive] = useState<'brief' | 'checklist' | 'questions'>('brief')
  const labels = { brief: 'Project brief', checklist: 'Checklist', questions: 'Questions' }
  return (
    <section className="brief paper">
      <nav aria-label="Final brief">
        <p>FINAL BRIEF</p>
        {(['brief', 'checklist', 'questions'] as const).map((k) => (
          <button
            key={k}
            aria-current={k === active ? 'location' : undefined}
            onClick={() => setActive(k)}
          >
            {labels[k]}
          </button>
        ))}
      </nav>
      <article>
        <div className="briefTop">
          <h1>{labels[active]}</h1>
          <div className="actions">
            <button onClick={active === 'questions' ? questions : edit}>
              <Icon name="pencil" />
              Edit
            </button>
            <i />
            <Copy primary label={'Copy ' + active} text={view.copy[active]} />
          </div>
        </div>
        <div className="output">
          {view.copy[active].split(/\n\n+/).map((part, i) => {
            const [first, ...body] = part.split('\n')
            return (
              <div key={i}>
                {active === 'brief' && body.length ? (
                  <>
                    <h2>{first}</h2>
                    {body.join('\n')}
                  </>
                ) : (
                  part
                )}
              </div>
            )
          })}
        </div>
      </article>
    </section>
  )
}
