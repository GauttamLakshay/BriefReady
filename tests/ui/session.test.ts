import { afterEach, describe, expect, it, vi } from 'vitest'
import { decisionSchema, requestSchema } from '../../src/contracts'
import type { AnalysisResult, ReviewEvent, ReviewRequest, View } from '../../src/contracts'
import * as review from '../../src/review'
import { createSession } from '../../src/ui/session'
import type { Engine } from '../../src/ui/session'
import { queue } from '../../src/ui/Findings'
import initial from '../../docs/plan/examples/first-view.json'
import revised from '../../docs/plan/examples/revised-view.json'
import actions from '../../docs/plan/examples/payment-change.json'
import response from '../../docs/plan/examples/response.json'
import raw from '../../docs/plan/examples/request.json'

const request = requestSchema.parse(raw)
const sample = initial.doc.original
function harness() {
  const events: ReviewEvent[] = []
  const engine: Engine<View> = {
    start: (doc) => ({ ...initial, doc }) as View,
    view: (state) => state,
    reduce: (state, event) => {
      events.push(event)
      return {
        ...state,
        mode: event.type === 'AI_BEGIN' ? 'pending' : event.type === 'AI_OK' ? 'assisted' : 'local',
      }
    },
  }
  let complete!: (r: AnalysisResult) => void
  const remote = vi.fn(
    (_request: ReviewRequest, _signal: AbortSignal) =>
      new Promise<AnalysisResult>((resolve) => {
        complete = resolve
      }),
  )
  const session = createSession(engine, remote)
  session.start(sample)
  return {
    session,
    remote,
    events,
    respond: (data: unknown) => complete({ ok: true, data } as AnalysisResult),
  }
}
afterEach(() => vi.useRealTimers())

describe('Carbon integration', () => {
  it('starts a real review with an empty approval list and preserves invalid input', () => {
    const session = createSession(review)
    expect(session.start('   ')).toBeTruthy()
    expect(session.start('🌐'.repeat(6001))).toBeTruthy()
    expect(session.start('🌐'.repeat(6000))).toBeUndefined()
    const original = 'Build a clinic website. Accept appointment requests.'
    session.start(original)
    const state = session.read()!
    expect(state.local.doc.original).toBe(original)
    expect(state.view.doc.original).toBe(original)
    expect(state.view.checklistKeys).toEqual([])
    expect(state.view.items.some((r) => r.finding.key === 'feature.booking' && r.canApprove)).toBe(true)
    expect(state.local.local.some((r) => r.key === 'feature.booking')).toBe(true)
    expect(queue(state).some((r) => r.key === 'payment')).toBe(false)
    expect(session.start('')).toBeTruthy()
    expect(session.read()).toBe(state)
  })
  it('renders the supplied question order and forwards every reversal event unchanged', () => {
    const { session, events } = harness()
    const state = session.read()!
    expect(queue(state).map((q) => q.key)).toEqual(initial.questionKeys)
    expect(queue({ ...state, view: revised as View }).map((q) => q.key)).toEqual(revised.questionKeys)
    for (const { event } of actions.steps) session.act(event as Parameters<typeof session.act>[0])
    expect(events).toEqual(actions.steps.map((s) => s.event))
    expect(state.local.local.every((row) => decisionSchema.safeParse(row).success)).toBe(true)
  })
  it('sends only one approved, matching request and accepts the matching response', async () => {
    const { session, remote, respond, events } = harness()
    await session.send({ ...request, revision: 2 })
    await session.send({ ...request, clauses: request.clauses.slice(0, 1) })
    expect(remote).not.toHaveBeenCalled()
    const pending = session.send(request)
    await session.send(request)
    expect(remote).toHaveBeenCalledTimes(1)
    expect(remote.mock.calls[0][0]).toStrictEqual(request)
    respond(response)
    await pending
    expect(events.map((e) => e.type)).toEqual(['AI_BEGIN', 'AI_OK'])
  })
  it('rejects mismatched IDs and retains the local draft', async () => {
    const { session, events, respond } = harness()
    const pending = session.send(request)
    respond({ ...response, requestId: 'wrong_request' })
    await pending
    expect(events.at(-1)).toMatchObject({ type: 'AI_FAIL', code: 'INVALID_MODEL' })
    expect(session.read()?.local.doc.original).toBe(sample)
  })
  it('closes pending work before a human event and ignores a late success', async () => {
    const { session, remote, respond, events } = harness()
    const pending = session.send(request)
    session.act({ type: 'APPROVE', key: 'website' })
    expect(remote.mock.calls[0][1].aborted).toBe(true)
    respond(response)
    await pending
    expect(events.map((e) => e.type)).toEqual(['AI_BEGIN', 'AI_FAIL', 'APPROVE'])
  })
  it('does not reopen an old review after reset', async () => {
    const { session, remote, respond, events } = harness()
    const pending = session.send(request)
    session.reset()
    expect(remote.mock.calls[0][1].aborted).toBe(true)
    expect(session.read()).toBeNull()
    session.start('Build a portfolio website.')
    respond(response)
    await pending
    expect(session.read()?.local.doc.revision).toBe(2)
    expect(events.map((e) => e.type)).toEqual(['AI_BEGIN'])
  })
  it('expires after eight seconds even when transport ignores cancellation', async () => {
    vi.useFakeTimers()
    const { session, events, respond, remote } = harness()
    const pending = session.send(request)
    vi.advanceTimersByTime(8000)
    expect(remote.mock.calls[0][1].aborted).toBe(true)
    respond(response)
    await pending
    expect(events.at(-1)).toMatchObject({ type: 'AI_FAIL', code: 'TIMEOUT' })
  })
})
