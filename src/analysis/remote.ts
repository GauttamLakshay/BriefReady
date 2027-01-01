import type { AnalysisResult, ReviewRequest } from '../contracts/index'
import { MAX_BODY_BYTES, failureSchema, parseResponse, requestSchema, statusCodes } from './validation'
let clientKey: string | undefined
// One active review per tab. Reject concurrent double clicks, including
// a second click with a freshly minted request ID. The UI owns revision resets.
const pending = new Map<number, AbortSignal>()
export async function analyse(request: ReviewRequest, signal: AbortSignal): Promise<AnalysisResult> {
  if (signal.aborted) return { ok: false, code: 'CANCELLED' }
  const parsed = requestSchema.safeParse(request)
  if (!parsed.success) return { ok: false, code: 'BAD_REQUEST' }
  const payload = JSON.stringify(parsed.data)
  if (new TextEncoder().encode(payload).length > MAX_BODY_BYTES) return { ok: false, code: 'TOO_LARGE' }
  const previous = pending.get(parsed.data.revision)
  if (previous && !previous.aborted) return { ok: false, code: 'CANCELLED' }
  pending.set(parsed.data.revision, signal)
  const controller = new AbortController()
  let expired = false
  const cancel = () => controller.abort()
  signal.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(() => {
    expired = true
    controller.abort()
  }, 8000)
  try {
    clientKey ??= globalThis.crypto?.randomUUID?.()
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (clientKey) headers['X-Review-Client'] = clientKey
    const response = await fetch('/api/review', {
      method: 'POST',
      headers,
      body: payload,
      signal: controller.signal,
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    })
    let body: unknown
    try {
      body = await response.json()
    } catch {
      return { ok: false, code: expired ? 'TIMEOUT' : signal.aborted ? 'CANCELLED' : 'INVALID_MODEL' }
    }
    if (signal.aborted || expired) return { ok: false, code: expired ? 'TIMEOUT' : 'CANCELLED' }
    if (!response.ok) {
      const f = failureSchema.safeParse(body)
      return {
        ok: false,
        code: f.success && statusCodes[f.data.code] === response.status ? f.data.code : 'UNAVAILABLE',
      }
    }
    if (response.status !== 200) return { ok: false, code: 'INVALID_MODEL' }
    const result = parseResponse(body, parsed.data)
    return result ? { ok: true, data: result } : { ok: false, code: 'INVALID_MODEL' }
  } catch {
    return { ok: false, code: expired ? 'TIMEOUT' : signal.aborted ? 'CANCELLED' : 'NETWORK' }
  } finally {
    if (pending.get(parsed.data.revision) === signal) pending.delete(parsed.data.revision)
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}
