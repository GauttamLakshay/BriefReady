import { useState } from 'react'
import type { ReviewEvent, View, Decision } from '../contracts'
import type { Session } from './session'
import { Editor, Evidence, Original, queue } from './Findings'
import type { Act } from './Findings'
import { Dialog, Copy } from './Controls'
import { Icon } from './Icon'
import { questionInsight, scopeChanges, completionCriteria } from './insights'
import clarifications from './art/clarifications.webp'

type Answer = Extract<ReviewEvent, { type: 'ANSWER' }>
export type Draft = Pick<Answer, 'text' | 'choice' | 'role'> & { template?: string }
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

function ScopeCheck({ view }: { view: View }) {
  const [message, setMessage] = useState('')
  const [submitted, setSubmitted] = useState<string | null>(null)
  const result = submitted === null ? null : scopeChanges(view, submitted)
  return <details className="insights-panel"><summary>Scope change check</summary>
    <p>Paste a new client request to compare it against current findings and approved scope. This local check is advisory; it never modifies the brief.</p>
    <label>New client message<textarea value={message} onChange={e => { setMessage(e.target.value); setSubmitted(null) }} /></label>
    <button className="subtle" disabled={!message.trim()} onClick={() => setSubmitted(message)}>Check for scope changes</button>
    {result && <div aria-live="polite">
      {result.error ? <p role="alert">{result.error}</p> : result.changes.length ? result.changes.map((c, i) => <div className="insight-result" key={i}><strong>{c.state}: {c.label}</strong><p>{c.source}</p>{c.previous && <p>Existing: {c.previous} ({c.approved ? 'approved task' : 'not an approved task'})</p>}</div>) : <p>No explicit findings detected. Review the full message manually.</p>}
      <p>The check cannot reliably detect paraphrases, omissions or every new requirement. Confirm changes with the client before revising scope.</p>
    </div>}
  </details>
}

function CompletionChecks({ view, accepted, toggle }: { view: View; accepted: Set<string>; toggle: (id: string) => void }) {
  const criteria = completionCriteria(view)
  return <details className="insights-panel"><summary>Definition of done</summary>
    <p>Suggested acceptance checks for approved tasks. Select a check to add it to the project brief as an unverified reviewer-selected criterion; selection does not mean the work passed.</p>
    {criteria.length ? criteria.map(c => <label className="insight-check" key={c.id}><input type="checkbox" checked={accepted.has(c.id)} onChange={() => toggle(c.id)} /><span><strong>{c.label}</strong><br />{c.text}</span></label>) : <p>Approve supported tasks in Analysis to generate checks.</p>}
  </details>
}

function Conflicts({ view }: { view: View }) {
  const conflicts = view.items.filter(r => r.finding.status === 'Unclear' && r.finding.flags.includes('conflict'))
  return <details className="insights-panel" open={conflicts.length ? true : undefined}><summary>Contradiction check · {conflicts.length} detected</summary>
    {conflicts.length ? conflicts.map(({ finding }) => <div key={finding.key} className="insight-result"><strong>{finding.label}</strong><p>{finding.question}</p><p>Evidence: {finding.sourceIds.join(', ')}. Inspect these references before choosing the controlling decision.</p></div>) : <p>No explicit contradictions detected by the current rules. This is not a guarantee that all requirements agree.</p>}
  </details>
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
  accepted,
  toggleCriterion,
}: {
  session: Session
  selected: string
  select: (k: string) => void
  drafts: Map<string, Draft>
  update: (key: string, draft: Draft) => void
  act: Act
  back: () => void
  brief: () => void
  accepted: Set<string>
  toggleCriterion: (id: string) => void
}) {
  const [dialog, show] = useState<'original' | 'edit' | 'review' | null>(null)
  const [error, setError] = useState('')
  const { view, local } = session
  const open = queue(session)
  const other =
    view.items
      .filter(
        (r) =>
          !view.questionKeys.includes(r.finding.key) &&
          (r.finding.key === selected || view.replies.some((reply) => reply.key === r.finding.key)),
      )
      .map((r) => r.finding) ?? []
  const topics = [...open, ...other]
  const current = topics.find((f) => f.key === selected) ?? topics[0]
  const close = () => show(null)
  const tools = <div className="review-tools"><Conflicts view={view}/><ScopeCheck view={view}/><CompletionChecks view={view} accepted={accepted} toggle={toggleCriterion}/></div>
  function jump(key: string) {
    setError('')
    select(key)
  }
  const heading = (
    <>
      <h1>
        <img src={clarifications} alt="Clarifications" />
      </h1>
      <p>Review the client’s response and confirm it.</p>
    </>
  )
  if (!current)
    return (
      <section className="clarify">
        {heading}
        <p>No active questions.</p>
        {tools}
        <div className="toolbar">
          <button onClick={back}>Analysis</button>
          <button onClick={brief}>Project brief</button>
        </div>
      </section>
    )
  const { key, question, label } = current
  const insight = questionInsight(current, view)
  const index = topics.indexOf(current)
  // A retired provider reply stays in history even when its question reopens.
  const previous = view.replies.find((r) => r.key === key && current.sourceIds.includes(r.id))
  const draft = drafts.get(key) ?? blank
  const length = Array.from(draft.text).length
  const next = topics[(index + 1) % topics.length]
  function save() {
    if (!draft.text.trim() || length > 1200) {
      setError('Enter the client’s reply in 1–1,200 characters.')
      return
    }
    if (draft.template && (draft.template.match(/\[[^\]]+\]|…/g) ?? []).some(part => draft.text.includes(part))) {
      setError('Replace all example placeholders with the actual client reply before confirming.')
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
      {tools}
      <div className="review">
        <div className="topics">
          {topics.map((f) => (
            <button key={f.key} aria-pressed={key === f.key} onClick={() => jump(f.key)}>
              <span>{f.status === 'Confirmed' && key !== f.key && <Icon name="check" />}</span>
              {f.label}
              <small>
                {key === f.key ? 'Selected' : f.status === 'Confirmed' ? 'Answered' : questionInsight(f, view).priority}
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
            <button onClick={() => show('review')}>Edit finding</button>
          </div>
          <div className="context">
            <p>
              {current.status} · {label}
            </p>
          </div>
          {(current.sourceIds.length > 0 || view.replies.some((r) => r.key === key)) && (
            <Evidence session={session} finding={current} />
          )}
          {question && (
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
          {question && <div className="insights-panel answer-help">
            <strong>{insight.priority} priority · Impact if unanswered</strong><p>{insight.impact}</p>
            {!!insight.affected.length && <p>Related decisions: {insight.affected.join(', ')}</p>}
            <details><summary>Smart answer suggestions</summary>
              <p>Local example drafts, not actual client replies. Edit them to match the client’s answer before confirmation.</p>
              {insight.drafts.map((text, i) => <button className="insight-draft" key={text} onClick={() => {
                if (draft.text && !confirm('Replace the unsaved reply draft?')) return
                update(key, { ...draft, text, template: text, role: 'constraint', choice: key === 'payment' ? (['pickup', 'online', 'both'] as const)[i] ?? null : null })
              }}>{text}</button>)}
            </details>
          </div>}
          {view.showComparison && key === 'payment' && <Comparison />}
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
          <div className="toolbar">
            <button onClick={back}>Analysis</button>
            <Copy label={'Copy questions (' + open.length + ')'} text={view.copy.questions} />
            <button onClick={brief}>
              Project brief
              <Icon name="arrow" />
            </button>
          </div>
        </article>
      </div>
      {dialog === 'original' && (
        <Dialog title="Client message" close={close}>
          <Original doc={local.doc} ids={current.sourceIds} />
        </Dialog>
      )}
      {dialog === 'edit' && <QuestionEditor finding={current} act={act} close={close} />}
      {dialog === 'review' && (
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
