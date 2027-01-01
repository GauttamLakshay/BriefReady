import { MAX_BODY_BYTES, requestSchema, statusCodes, type WireCode } from '../src/analysis/validation'
import { MODEL, modelInput, parseModel, type AiBinding } from './provider'
interface RateLimit {
  limit(input: { key: string }): Promise<{ success: boolean }>
}
export interface WorkerEnv {
  AI?: AiBinding
  REVIEW_LIMITER?: RateLimit
  ROUTE_LIMITER?: RateLimit
  ASSETS?: { fetch(request: Request): Promise<Response> }
}

const error = (code: WireCode) =>
  Response.json(
    { version: 1, code },
    {
      status: statusCodes[code],
      headers: { 'Cache-Control': 'no-store', ...(code === 'METHOD' ? { Allow: 'POST' } : {}) },
    },
  )
async function readBody(request: Request): Promise<unknown> {
  const contentLength = request.headers.get('content-length')
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) throw new RangeError('size')
  if (!request.body) throw new SyntaxError('body')
  const reader = request.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0,
    body = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => {})
        throw new RangeError('size')
      }
      body += decoder.decode(value, { stream: true })
    }
    body += decoder.decode()
    return JSON.parse(body)
  } finally {
    reader.releaseLock()
  }
}
export async function handle(request: Request, env: WorkerEnv, timeoutMs = 7000): Promise<Response> {
  const url = new URL(request.url)
  if (url.pathname !== '/api/review')
    return url.pathname.startsWith('/api/')
      ? error('BAD_REQUEST')
      : env.ASSETS
        ? env.ASSETS.fetch(request)
        : new Response('Not found', { status: 404 })
  if (url.search) return error('BAD_REQUEST')
  if (request.method !== 'POST') return error('METHOD')
  if (request.headers.get('Origin') !== url.origin) return error('FORBIDDEN')
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    return error('MEDIA_TYPE')
  let body: unknown
  try {
    body = await readBody(request)
  } catch (e) {
    return error(e instanceof RangeError ? 'TOO_LARGE' : 'BAD_REQUEST')
  }
  if (typeof body === 'object' && body !== null && (!('consent' in body) || body.consent !== true))
    return error('FORBIDDEN')
  if (
    typeof body === 'object' &&
    body !== null &&
    'clauses' in body &&
    Array.isArray(body.clauses) &&
    (body.clauses.length > 80 ||
      body.clauses.reduce((n, c) => n + (typeof c?.text === 'string' ? Array.from(c.text).length : 0), 0) >
        6000)
  )
    return error('TOO_LARGE')
  const parsed = requestSchema.safeParse(body)
  if (!parsed.success) return error('BAD_REQUEST')

  const header = request.headers.get('X-Review-Client')
  if (header !== null && !/^[A-Za-z0-9_-]{16,64}$/.test(header)) return error('BAD_REQUEST')
  const { AI, REVIEW_LIMITER, ROUTE_LIMITER } = env
  if (!AI || !REVIEW_LIMITER || !ROUTE_LIMITER) return error('UNAVAILABLE')
  let timer: ReturnType<typeof setTimeout> | undefined
  let timedOut = false
  try {
    const result = await Promise.race([
      (async () => {
        if (!(await ROUTE_LIMITER.limit({ key: 'review' })).success) return error('RATE_LIMIT')
        if (!(await REVIEW_LIMITER.limit({ key: header ?? 'anonymous' })).success) return error('RATE_LIMIT')
        if (timedOut) return error('TIMEOUT')
        const raw = await AI.run(MODEL, modelInput(parsed.data))
        const suggestions = parseModel(raw, parsed.data)
        if (!suggestions) return error('INVALID_MODEL')
        return Response.json(
          { version: 1, requestId: parsed.data.requestId, revision: parsed.data.revision, suggestions },
          { headers: { 'Cache-Control': 'no-store' } },
        )
      })(),
      new Promise<Response>((resolve) => {
        timer = setTimeout(() => {
          timedOut = true
          resolve(error('TIMEOUT'))
        }, timeoutMs)
      }),
    ])
    return result
  } catch {
    return error('UNAVAILABLE')
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}
export default {
  fetch(request: Request, env: WorkerEnv) {
    return handle(request, env)
  },
}
