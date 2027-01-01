import { analyse, prepare } from '../analysis'
import { parseResponse, requestSchema } from '../contracts'
import type { Document, Prepared, ReviewEvent, ReviewRequest, Suggestion, View } from '../contracts'

// The UI never inspects or constructs the review module's private state.
export interface Engine<State> {
  start(doc: Document, local: Suggestion[]): State
  view(state: State): View
  reduce(state: State, event: ReviewEvent): State
}

export type Local = Extract<Prepared, { ok: true }>
export type Session = { local: Local; view: View; sent: boolean; feedback: string }
export type Action = Exclude<ReviewEvent, { type: 'AI_BEGIN' | 'AI_OK' | 'AI_FAIL' }>
type Pending = {
  request: ReviewRequest
  controller: AbortController
  timer: ReturnType<typeof setTimeout>
}

export function createSession<State>(engine: Engine<State>, remote = analyse) {
  let revision = 0
  let snapshot: Session | null = null
  let active: { state: State } | null = null
  let pending: Pending | null = null
  const listeners = new Set<() => void>()
  function publish(next: Session | null) {
    snapshot = next
    listeners.forEach((fn) => fn())
  }
  function dispatch(event: ReviewEvent, feedback = '', sent = snapshot?.sent ?? false) {
    if (!snapshot || !active) return
    const state = engine.reduce(active.state, event)
    const view = engine.view(state)
    active = { state }
    if (event.type === 'ANSWER') {
      const before = snapshot.view
      const saved = view.replies.length > before.replies.length
      const removed = before.checklistKeys.filter((k) => !view.checklistKeys.includes(k))
      const stillOpen = view.questionKeys.includes(event.key)
      if (!saved)
        feedback =
          (view.notice !== before.notice && view.notice) ||
          'Reply unchanged. Check the current decision before replacing it.'
      else if (stillOpen) feedback = 'Reply recorded. The decision still needs clarification.'
      else feedback = 'Reply recorded.'
      if (removed.length) {
        const labels = before.items
          .filter((r) => removed.includes(r.finding.key))
          .map((r) => r.finding.label)
        feedback += ' Removed from checklist: ' + labels.join(', ')
      }
      if (
        view.questionKeys.includes('payment.provider') &&
        !before.questionKeys.includes('payment.provider')
      )
        feedback += ' Payment provider is now open.'
    }
    if (!feedback && view.mode === 'fallback' && view.notice === snapshot.view.notice)
      feedback = 'Local review is still available.'
    publish({ ...snapshot, view, feedback, sent })
  }
  function stop() {
    const current = pending
    pending = null
    if (current) {
      clearTimeout(current.timer)
      current.controller.abort()
    }
    return current
  }
  function fail(code: Extract<ReviewEvent, { type: 'AI_FAIL' }>['code']) {
    const job = stop()
    if (!job) return
    const reason =
      code === 'TIMEOUT'
        ? 'AI assistance timed out.'
        : code === 'CANCELLED'
          ? 'AI assistance cancelled.'
          : code === 'RATE_LIMIT'
            ? 'AI request limit reached.'
            : code === 'INVALID_MODEL'
              ? 'The AI response could not be verified.'
              : 'AI assistance is unavailable.'
    dispatch(
      { type: 'AI_FAIL', code, requestId: job.request.requestId, revision: job.request.revision },
      reason + ' Local review is still available.',
    )
  }
  return {
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    read: () => snapshot,
    start(original: string) {
      if (snapshot?.local.doc.original === original) return
      const local = prepare(original, revision + 1)
      if (!local.ok) return local.message
      const next = { state: engine.start(local.doc, local.local) }
      const view = engine.view(next.state)
      stop()
      revision++
      active = next
      publish({ local, view, sent: false, feedback: '' })
    },
    reset() {
      stop()
      active = null
      publish(null)
    },
    cancel() {
      fail('CANCELLED')
    },
    act(event: Action) {
      fail('CANCELLED')
      dispatch(event)
    },
    async send(request: ReviewRequest) {
      if (!snapshot || snapshot.sent || pending || !active) return
      const { masked, doc } = snapshot.local
      if (
        !masked ||
        !requestSchema.safeParse(request).success ||
        request.revision !== doc.revision ||
        request.clauses.length !== masked.length ||
        request.clauses.some((c, i) => c.id !== masked[i].id || c.headingId !== masked[i].headingId) ||
        new TextEncoder().encode(JSON.stringify(request)).length > 40960
      )
        return
      const job: Pending = {
        request,
        controller: new AbortController(),
        timer: setTimeout(() => fail('TIMEOUT'), 8000),
      }
      pending = job
      const ids = { requestId: request.requestId, revision: request.revision }
      dispatch({ type: 'AI_BEGIN', ...ids }, '', true)
      if (snapshot.view.mode !== 'pending') {
        stop()
        return
      }
      try {
        const result = await remote(request, job.controller.signal)
        if (pending !== job) return
        if (!result.ok) {
          fail(result.code)
          return
        }
        const checked = parseResponse(request, result.data)
        if (!checked) {
          fail('INVALID_MODEL')
          return
        }
        clearTimeout(job.timer)
        pending = null
        dispatch({ type: 'AI_OK', ...ids, suggestions: checked.suggestions })
      } catch {
        if (pending === job) fail('NETWORK')
      }
    },
  }
}
export type Controller = ReturnType<typeof createSession>
