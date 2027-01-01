import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import type { Decision, Document as Source, Row, View } from '../contracts'
import { decisionSchema } from '../contracts'
import type { Action, Session } from './session'
import { Dialog } from './Controls'
import { Icon } from './Icon'
import { clarity, initialClarity, questionInsight } from './insights'
import { Copy } from './Controls'
import analysis from './art/analysis.webp'
import questionTitle from './art/questions.webp'
import scope from './art/scope.webp'
import ideas from './art/ideas.webp'

export type Act = (event: Action) => void
export function queue({ view }: Session) {
  const rows = new Map(view.items.map((r) => [r.finding.key, r.finding]))
  return view.questionKeys.flatMap((k) => rows.get(k) ?? [])
}

export function Original({ doc, ids = [] }: { doc: Source; ids?: string[] }) {
  const selected = new Set(ids)
  for (const clause of doc.clauses)
    if (selected.has(clause.id) && clause.headingId) selected.add(clause.headingId)
  let end = 0
  const focus = useRef<HTMLElement>(null)
  const key = ids.join(',')
  useEffect(() => {
    focus.current?.scrollIntoView({ block: 'nearest' })
  }, [key])
  return (
    <div className="original" tabIndex={0} aria-label="Original client request">
      {doc.clauses.map((c) => {
        const gap = doc.original.slice(end, c.start)
        end = c.end
        const words = doc.original.slice(c.start, c.end)
        return (
          <Fragment key={c.id}>
            {gap}
            {selected.has(c.id) ? <mark ref={c.id === ids[0] ? focus : null}>{words}</mark> : words}
          </Fragment>
        )
      })}
      {doc.original.slice(end)}
    </div>
  )
}

export function Evidence({ session, finding }: { session: Session; finding: Decision }) {
  const { sourceIds } = finding
  return (
    <>
      {!sourceIds.length && <p>Missing · No source was supplied for this decision.</p>}
      {sourceIds.some((id) => id.startsWith('S')) && (
        <Original doc={session.local.doc} ids={sourceIds} />
      )}
      {session.view.replies
        .filter((r) => r.key === finding.key || sourceIds.includes(r.id))
        .map((r) => (
          <p className="verbatim" key={r.id}>
            {!sourceIds.includes(r.id) && 'Earlier reply · '}
            {r.id}
            {r.replaces ? ' replaces ' + r.replaces : ''} · {r.text}
          </p>
        ))}
    </>
  )
}

const roles = {
  task: 'Task',
  constraint: 'Constraint',
  excluded: 'Excluded',
  later: 'Later',
  open: 'Open',
}
export function Editor({
  view,
  row,
  close,
  act,
}: {
  view: View
  row?: Row
  close: () => void
  act: Act
}) {
  const original = row?.finding
  const [label, setLabel] = useState(original?.label ?? '')
  const [status, setStatus] = useState<Decision['status']>(original?.status ?? 'Confirmed')
  const [role, setRole] = useState(original?.role === 'open' ? 'task' : (original?.role ?? 'task'))
  const [question, setQuestion] = useState(original?.question ?? '')
  const [ids, setIds] = useState(original?.sourceIds ?? [])
  const [error, setError] = useState('')
  const [newKey] = useState(
    () =>
      'manual.' +
      Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) =>
        n.toString(16).padStart(2, '0'),
      ).join(''),
  )
  const sources = view.doc.clauses.map((c) => ({
    id: c.id,
    text: view.doc.original.slice(c.start, c.end),
  }))
  const replies = view.replies.filter((r) => original?.sourceIds.includes(r.id))
  function verify() {
    const item = decisionSchema.safeParse({
      key: original?.key ?? newKey,
      label,
      status,
      flags: original?.flags ?? [],
      role: status === 'Confirmed' ? role : 'open',
      question: status === 'Confirmed' ? null : question,
      sourceIds: status === 'Missing' ? [] : ids,
    })
    if (!item.success) {
      setError('Check the label, question and evidence. Select 1–12 sources for Confirmed or Unclear.')
      return
    }
    act({ type: 'REVIEW', item: item.data })
    close()
  }
  return (
    <Dialog title={original ? 'Review finding' : 'Add a finding'} close={close}>
      <label>
        Label
        <input value={label} onChange={(e) => setLabel(e.target.value)} />
      </label>
      {original && label !== original.label && (
        <button
          className="subtle"
          disabled={!label.trim() || Array.from(label).length > 160}
          onClick={() => {
            act({ type: 'EDIT', key: original.key, label })
            close()
          }}
        >
          Save wording for recheck
        </button>
      )}
      <label>
        Status
        <select value={status} onChange={(e) => setStatus(e.target.value as Decision['status'])}>
          <option>Confirmed</option>
          <option>Unclear</option>
          <option>Missing</option>
        </select>
      </label>
      {status === 'Confirmed' ? (
        <label>
          Role
          <select value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
            {Object.entries(roles)
              .filter(([k]) => k !== 'open')
              .map(([key, name]) => (
                <option value={key} key={key}>
                  {name}
                </option>
              ))}
          </select>
        </label>
      ) : (
        <label>
          Question
          <textarea value={question} onChange={(e) => setQuestion(e.target.value)} />
        </label>
      )}
      {status !== 'Missing' && (
        <fieldset>
          <legend>Supporting evidence</legend>
          {[...sources, ...replies].map(({ id, text }) => (
            <label key={id} className="verbatim">
              <input
                type="checkbox"
                checked={ids.includes(id)}
                onChange={(e) => setIds(e.target.checked ? [...ids, id] : ids.filter((i) => i !== id))}
              />{' '}
              {id} · {text}
            </label>
          ))}
        </fieldset>
      )}
      <p>Check the exact wording. Verified tasks still require separate approval.</p>
      {error && <p role="alert">{error}</p>}
      <button className="primary" onClick={verify}>
        Verify finding
      </button>
    </Dialog>
  )
}

export function Analysis({
  session,
  act,
  review,
  brief,
  assist,
}: {
  session: Session
  act: Act
  review: (key?: string) => void
  brief: () => void
  assist?: () => void
}) {
  const { local, view } = session
  const [all, setAll] = useState(false)
  const before = useMemo(() => initialClarity(local.doc.original), [local.doc.original])
  const now = clarity(view.items)
  const [detail, setDetail] = useState<Decision | null>(null)
  const [editor, setEditor] = useState<{ row?: Row } | null>(null)
  const questions = queue(session)
  const findings = view.items.map((r) => r.finding)
  const tasks = findings.filter((f) => f.role === 'task')
  const approvedCount = view.items.filter((r) => r.finding.role === 'task' && r.approved).length
  const other = findings.filter((f) => f.role !== 'task' && f.role !== 'open')
  function point(f: Decision) {
    const row = view.items.find((r) => r.finding.key === f.key)
    return (
      <div className="finding" key={f.key}>
        {row && f.role === 'task' && (
          <button
            role="checkbox"
            aria-checked={row.approved}
            disabled={!row.canApprove && !row.approved}
            aria-label={(row.approved ? 'Revoke ' : 'Approve ') + f.label}
            onClick={() => act({ type: row.approved ? 'REVOKE' : 'APPROVE', key: f.key })}
          >
            <span>{row.approved && <Icon name="check" />}</span>
          </button>
        )}
        <button className="inspect" onClick={() => setDetail(f)}>
          {f.label}
          <em>
            {f.status} · {roles[f.role]}
            {row?.needsCheck
              ? ' · Check source'
              : row?.approved
                ? ' · Approved'
                : row && f.role === 'task'
                  ? ' · Awaiting approval'
                  : ''}
          </em>
        </button>
      </div>
    )
  }
  return (
    <section className="analysis">
      <div className="stageHead">
        <div>
          <h1>
            <img src={analysis} alt="Analysis" />
          </h1>
          <p>Review the client request, clarify the unknowns, and confirm scope.</p>
        </div>
        <div className="metrics" aria-label="Review summary">
          <span>
            <b>{approvedCount}/{tasks.length}</b> tasks approved
          </span>
          <span>
            <b>{questions.length}</b> open {questions.length === 1 ? 'question' : 'questions'}
          </span>
          <span>
            <b>{other.length}</b> {other.length === 1 ? 'decision' : 'decisions'}
          </span>
          <small>{view.mode === 'assisted' ? 'Assisted' : 'Local'}</small>
        </div>
      </div>
      <section className="insights-panel clarity-bar" aria-label="Project clarity">
        <div className="score-row">
          <div className="score-heading">
            <h2>Project clarity</h2>
            <strong aria-live="polite">{now.score}%</strong>
          </div>
          <progress aria-label="Project clarity score" value={now.score} max={100} />
          <p className="score-meta">
            Initial {before.score}% · Current {now.score}% · {now.confirmed} confirmed · {now.unclear} unclear · {now.missing} missing
          </p>
        </div>
        <div className="clarity-links">
          <details>
            <summary>How the score works</summary>
            <p>
              Confirmed findings count as 1, unclear or unchecked findings as 0.5, missing as 0. The score divides the
              total by the number of current findings. New findings can change the denominator. This measures identified
              requirements, not approval, project quality, or readiness to launch.
            </p>
          </details>
          <details>
            <summary>Before and after comparison</summary>
            <div className="insight-comparison">
              <div>
                <h3>Original request</h3>
                <pre>{local.doc.original}</pre>
              </div>
              <div>
                <h3>Current project brief</h3>
                <pre>{view.copy.brief || 'No confirmed commitments yet.'}</pre>
                <Copy label="Copy current brief" text={view.copy.brief} />
              </div>
            </div>
            <p>Only approved tasks and checked constraints enter the brief. Open decisions remain marked as to be confirmed.</p>
          </details>
        </div>
      </section>
      <div className="columns">
        <article className="message paper">
          Client message
          <Original doc={local.doc} ids={detail?.sourceIds} />
          <div className="toolbar">
            <button onClick={() => setEditor({})}>+ Add finding</button>
            {assist && <button onClick={assist}>Try AI assistance</button>}
          </div>
        </article>
        <div className="questions">
          <h2>
            <img src={questionTitle} alt="Clarification questions" />
          </h2>
          <div className="questionList">
            {(all ? questions : questions.slice(0, 3)).map((q) => (
              <button key={q.key} className="question" onClick={() => review(q.key)}>
                <span>
                  <b>{q.label}</b> · {q.status} · {questionInsight(q, view).priority}
                </span>
                {q.question}
                <Icon name="next" />
              </button>
            ))}
            {!questions.length && <p>No open questions.</p>}
            {questions.length > 3 && (
              <button className="subtle" onClick={() => setAll(!all)}>
                {all ? 'Show top three' : 'Show all ' + questions.length + ' questions'}
              </button>
            )}
          </div>
          {questions.length > 0 ? (
            <>
              <button className="primary" onClick={() => review()}>
                Review questions
                <Icon name="arrow" />
              </button>
              <button className="subtle" onClick={brief}>
                Project brief
                <Icon name="arrow" />
              </button>
            </>
          ) : (
            <>
              <button className="primary" onClick={brief}>
                Project brief
                <Icon name="arrow" />
              </button>
              {!!view.replies.length && (
                <button className="secondary" onClick={() => review()}>
                  Review questions
                  <Icon name="arrow" />
                </button>
              )}
            </>
          )}
        </div>
        <div className="scope">
          <h2>
            <img src={scope} alt="Scope" />
            <button onClick={() => setEditor({})}>
              <Icon name="pencil" />
              Add
            </button>
          </h2>
          <div className="choices">{tasks.length ? tasks.map(point) : 'No confirmed tasks yet.'}</div>
          {!!other.length && (
            <>
              <h2>Client decisions</h2>
              <div className="choices">{other.map(point)}</div>
            </>
          )}
          {!!view.suggestions.length && (
            <>
              <h2>
                <img src={ideas} alt="Optional ideas" />
                <small>Not in scope</small>
              </h2>
              <div className="choices">
                {view.suggestions.map((s, i) => (
                  <p key={i}>{s}</p>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {detail && (
        <Dialog title={detail.label} close={() => setDetail(null)}>
          <p>
            {detail.status} · {roles[detail.role]}
          </p>
          <Evidence session={session} finding={detail} />
          <div className="toolbar">
            <button
              onClick={() => {
                setEditor({ row: view.items.find((r) => r.finding.key === detail.key) })
                setDetail(null)
              }}
            >
              Edit finding
            </button>
            <button onClick={() => review(detail.key)}>Record or replace reply</button>
          </div>
        </Dialog>
      )}
      {editor && <Editor view={view} act={act} row={editor.row} close={() => setEditor(null)} />}
    </section>
  )
}
