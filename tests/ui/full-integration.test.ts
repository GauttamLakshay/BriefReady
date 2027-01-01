import * as reviewEngine from '../../src/review'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReviewRequest, Suggestion } from '../../src/contracts'
import { createSession } from '../../src/ui/session'
import { queue } from '../../src/ui/Findings'
import { handle } from '../../worker/index'
import { MODEL, type AiBinding } from '../../worker/provider'
import paymentFlow from '../../docs/plan/examples/payment-change.json'
import initial from '../../docs/plan/examples/first-view.json'

const origin = 'https://briefready.example'
const schoolRequest = 'Create a school website. Store student records. Contact demo@example.org.'
const question: Suggestion = {
  key: 'feature.student_records',
  label: 'Student record storage',
  status: 'Unclear',
  role: 'open',
  sourceIds: ['S2'],
  flags: [],
  question: 'Which student records need to be stored, and who should have access?',
}

// Route the actual frontend fetch adapter into the actual Worker handler.
// Only Cloudflare's AI and rate-limit bindings are simulated.
function connectWorker(suggestions: Suggestion[]) {
  const run = vi.fn<AiBinding['run']>(async () => ({
    choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ suggestions }) } }],
  }))
  const limit = async () => ({ success: true })
  const requests: Request[] = []
  const transport = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe('/api/review')
    const headers = new Headers(init.headers)
    headers.set('Origin', origin)
    const request = new Request(origin + url, { ...init, headers })
    requests.push(request.clone())
    return handle(request, { AI: { run }, REVIEW_LIMITER: { limit }, ROUTE_LIMITER: { limit } })
  })
  vi.stubGlobal('fetch', transport)
  return { run, requests, transport }
}

function realSession(original: string) {
  const session = createSession(reviewEngine)
  expect(session.start(original)).toBeUndefined()
  expect(session.read()?.view?.mode).toBe('local')
  return session
}

function approvedPreview(session: ReturnType<typeof realSession>): ReviewRequest {
  const { masked, doc } = session.read()!.local
  expect(masked).not.toBeNull()
  return {
    version: 1,
    requestId: 'integration_check_01',
    revision: doc.revision,
    consent: true,
    clauses: masked!,
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('Complete local integration with the real review engine', () => {
  it('uses the installed engine for actual extraction, approvals and payment reversal', () => {
    const session = realSession(initial.doc.original)
    expect(session.read()?.view?.checklistKeys).toEqual([])
    for (const step of paymentFlow.steps) {
      session.act(step.event as Parameters<typeof session.act>[0])
      const view = session.read()!.view!
      expect(view.checklistKeys).toEqual(step.checklistKeys)
      expect(view.questionKeys.includes('payment.provider')).toBe(step.providerVisible)
    }
    expect(session.read()?.view?.copy.checklist).not.toMatch(/gateway/i)
  })

  it('sends the approved masked preview once and displays a new context-specific question', async () => {
    const { run, transport, requests } = connectWorker([question])
    const session = realSession(schoolRequest)
    expect(queue(session.read()!).some(q => q.key === question.key)).toBe(false)
    expect(transport).not.toHaveBeenCalled()
    const request = approvedPreview(session)
    expect(request.clauses[1].text).toBe('Store student records.')
    const pending = session.send(request)
    await session.send(request)
    await pending
    expect(transport).toHaveBeenCalledTimes(1)
    expect(run).toHaveBeenCalledTimes(1)
    const [model, input] = run.mock.calls[0]
    expect(model).toBe(MODEL)
    expect(JSON.parse(input.messages[1].content)).toEqual({ clauses: request.clauses })
    expect(JSON.stringify(input)).not.toContain('demo@example.org')
    expect(await requests[0].json()).toEqual(request)
    const state = session.read()!
    expect(state.view?.mode).toBe('assisted')
    expect(queue(state)).toContainEqual(question)
    expect(state.view?.copy.questions).toContain(question.question)
    expect(state.local.doc.original).toBe(schoolRequest)
    expect(state.view?.checklistKeys).toEqual([])
  })

  it('rejects a fabricated source from the model and retains the real local review', async () => {
    const { run } = connectWorker([{ ...question, sourceIds: ['S999'] }])
    const session = realSession(schoolRequest)
    const previous = session.read()!.view!
    await session.send(approvedPreview(session))
    const state = session.read()!
    expect(run).toHaveBeenCalledTimes(1)
    expect(state.view?.mode).toBe('fallback')
    expect(state.view?.items).toEqual(previous.items)
    expect(state.view?.copy).toEqual(previous.copy)
    expect(state.feedback).toContain('could not be verified')
  })
})
