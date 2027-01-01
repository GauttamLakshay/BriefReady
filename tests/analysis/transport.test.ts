import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyse, prepare } from '../../src/analysis'
import { statusCodes } from '../../src/analysis/validation'
import type { ReviewRequest } from '../../src/contracts'

const request: ReviewRequest = {
  requestId: 'synthetic_test',
  version: 1,
  revision: 1,
  consent: true,
  clauses: [{ id: 'S1', headingId: null, text: 'Build an event website.' }],
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
describe('opt-in analysis transport', () => {
  it('never sends a local request, unmasked preview or extra fields', async () => {
    const network = vi.fn()
    vi.stubGlobal('fetch', network)
    const local = prepare('Build a site. My name is Jane Doe.', 1)
    expect(local.ok).toBe(true)
    for (const invalid of [
      { ...request, consent: false },
      { ...request, original: 'private' },
      { ...request, clauses: [{ ...request.clauses[0], text: 'My name is Jane Doe.' }] },
    ]) {
      expect((await analyse(invalid as ReviewRequest, new AbortController().signal)).ok).toBe(false)
    }
    expect(network).not.toHaveBeenCalled()
  })
  it.each(Object.entries(statusCodes))('maps %s and never retries', async (code, status) => {
    const network = vi.fn(async () => Response.json({ version: 1, code }, { status }))
    vi.stubGlobal('fetch', network)
    expect(await analyse(request, new AbortController().signal)).toEqual({ ok: false, code })
    expect(network).toHaveBeenCalledTimes(1)
  })
  it('times out at eight seconds', async () => {
    vi.useFakeTimers()
    const network = vi.fn(
      (_url: unknown, options: RequestInit) =>
        new Promise((_resolve, reject) => options.signal!.addEventListener('abort', () => reject(Error()))),
    )
    vi.stubGlobal('fetch', network)
    const pending = analyse(request, new AbortController().signal)
    await vi.advanceTimersByTimeAsync(8000)
    expect(await pending).toEqual({ ok: false, code: 'TIMEOUT' })
    expect(network).toHaveBeenCalledTimes(1)
  })
  it('discards a late result after cancellation', async () => {
    const ctrl = new AbortController()
    vi.stubGlobal('fetch', async () => {
      ctrl.abort()
      return Response.json({ version: 1, revision: 1, requestId: request.requestId, suggestions: [] })
    })
    expect(await analyse(request, ctrl.signal)).toEqual({ ok: false, code: 'CANCELLED' })
  })
  it('handles an HTML response without throwing into the UI', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>Unavailable</html>'))
    expect(await analyse(request, new AbortController().signal)).toEqual({ ok: false, code: 'INVALID_MODEL' })
  })
})
it('allows only one in-flight analysis per revision even on a second request ID', async () => {
  const response = Response.json({ version: 1, code: 'UNAVAILABLE' }, { status: 503 })
  const network = vi.fn(async () => response)
  vi.stubGlobal('fetch', network)
  const ctrl = new AbortController()
  const first = analyse(request, ctrl.signal)
  const second = analyse({ ...request, requestId: 'second_attempt' }, ctrl.signal)
  expect(await second).toEqual({ ok: false, code: 'CANCELLED' })
  expect(await first).toEqual({ ok: false, code: 'UNAVAILABLE' })
  expect(network).toHaveBeenCalledTimes(1)
})
