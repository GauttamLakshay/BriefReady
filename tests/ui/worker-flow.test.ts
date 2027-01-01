import { afterEach, expect, it, vi } from 'vitest'
import { handle } from '../../worker'
import * as engine from '../../src/review'
import { createSession } from '../../src/ui/session'
import type { ReviewRequest } from '../../src/contracts'

afterEach(() => vi.unstubAllGlobals())

// Run the browser adapter and the Worker handler in-process. Only the platform
// bindings and transport are substituted. No actual inference or network calls.
function setup(suggestions: unknown[]) {
  const limit = async () => ({ success: true })
  const run = vi.fn(async () => ({
    choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ suggestions }) } }],
  }))
  const transport = vi.fn((path: string, init: RequestInit) => {
    const origin = 'https://briefready.example'
    const request = new Request(new URL(path, origin), init)
    request.headers.set('Origin', origin)
    return handle(request, { AI: { run }, REVIEW_LIMITER: { limit }, ROUTE_LIMITER: { limit } })
  })
  vi.stubGlobal('fetch', transport)
  const session = createSession(engine)
  session.start('Build an event website. Contact demo@example.org')
  const local = session.read()!.local
  const payload: ReviewRequest = {
    version: 1,
    revision: local.doc.revision,
    requestId: 'worker_roundtrip_01',
    consent: true,
    clauses: local.masked!,
  }
  return { session, run, transport, payload }
}

it('passes masked clauses through the Worker and adds an open question without approving work', async () => {
  const { session, transport, payload, run } = setup([
    {
      key: 'feature.tickets',
      label: 'Ticket collection',
      role: 'open',
      status: 'Missing',
      sourceIds: [],
      flags: [],
      question: 'How should visitors collect tickets?',
    },
  ])
  expect(transport).not.toHaveBeenCalled()
  await session.send(payload)
  await session.send(payload)
  expect(transport).toHaveBeenCalledTimes(1)
  const [url, init] = transport.mock.calls[0]
  expect(url).toBe('/api/review')
  expect(JSON.parse(String(init.body))).toEqual(payload)
  expect(String(init.body)).not.toMatch(/demo@example|original|replies|approved|offset/)
  expect(run).toHaveBeenCalledTimes(1)
  const view = session.read()!.view
  expect(view.mode).toBe('assisted')
  expect(view.copy.questions).toContain('How should visitors collect tickets?')
  expect(view.checklistKeys).toEqual([])
})

it('rejects invented evidence and restores the actual approved task on fallback', async () => {
  const { session, payload } = setup([
    {
      key: 'website',
      label: 'Build a website',
      role: 'task',
      status: 'Confirmed',
      flags: [],
      sourceIds: ['S99'],
      question: null,
    },
  ])
  session.act({ type: 'APPROVE', key: 'website' })
  const before = session.read()!.view.copy
  expect(before.checklist).toContain('website')
  await session.send(payload)
  expect(session.read()!.view.mode).toBe('fallback')
  expect(session.read()!.view.copy).toEqual(before)
})
