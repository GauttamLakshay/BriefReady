import { z } from 'zod'
import { hasObviousPrivate } from './mask'
import { isHeading, command } from './language'
import { extractLocal } from './local'
import {
  requestSchema as sharedRequestSchema,
  suggestionSchema,
  failureSchema,
  parseResponse as sharedParseResponse,
} from '../contracts/index'
import type { ReviewRequest, Suggestion, Failure } from '../contracts/index'
export { failureSchema, suggestionSchema }

// Shared schemas validate length, consent, sequential IDs and exact wire fields.
// Also require the source of a heading reference to be an actual heading.
export const requestSchema = sharedRequestSchema.superRefine((v, ctx) => {
  let active: string | null = null
  for (const c of v.clauses) {
    const heading = isHeading(c.text)
    if ((heading ? c.headingId !== null : c.headingId !== active) || hasObviousPrivate(c.text)) {
      ctx.addIssue({ code: 'custom', message: 'Invalid clause' })
    }
    if (heading) active = c.id
  }
})
export const suggestionsSchema = z.strictObject({ suggestions: z.array(suggestionSchema).max(40) })
export type WireRequest = ReviewRequest
export type WireCode = Failure['code']
export const statusCodes = {
  BAD_REQUEST: 400,
  FORBIDDEN: 403,
  METHOD: 405,
  TOO_LARGE: 413,
  MEDIA_TYPE: 415,
  RATE_LIMIT: 429,
  INVALID_MODEL: 502,
  UNAVAILABLE: 503,
  TIMEOUT: 504,
} as const satisfies Record<WireCode, number>
export const MAX_BODY_BYTES = 40960

// Rebuild only masked spans inside the validator. The original offsets never leave the tab.
function guards(request: WireRequest) {
  let original = ''
  const clauses = request.clauses.map(({ id, headingId, text }) => {
    const start = original.length
    original += text + '\n'
    return { id, headingId, start, end: start + text.length }
  })
  return new Map(extractLocal({ original, revision: request.revision, clauses }).map((row) => [row.key, row]))
}
const risky = new Set([
  'example',
  'history',
  'conditional',
  'preference',
  'conflict',
  'instruction',
  'needs_review',
  'vague',
])
export function validSuggestions(suggestions: Suggestion[], request: WireRequest): boolean {
  if (!suggestions.length || new Set(suggestions.map((s) => s.key)).size !== suggestions.length) return false
  const byId = new Map(request.clauses.map((c) => [c.id, c]))
  const local = guards(request)
  return suggestions.every((s) => {
    if (!s.sourceIds.every((id) => byId.has(id))) return false
    if ([s.label, s.question ?? ''].some((t) => hasObviousPrivate(t) || command.test(t))) return false
    const known = local.get(s.key)
    if (s.key === 'payment.provider' && !known) return false
    if (s.key.startsWith('payment') && !local.has('payment') && !local.has('ordering') && !known) return false
    if (s.key === 'payment.gateway' && !known) return false
    if (s.status === 'Missing') return !known || known.status === 'Missing'
    if (s.status === 'Unclear') {
      if (known?.flags.includes('conflict') && !known.sourceIds.every((id) => s.sourceIds.includes(id)))
        return false
      return true
    }
    if (s.flags.some((f) => risky.has(f))) return false
    if (
      s.sourceIds.some((id) => {
        const c = byId.get(id)!
        return (
          isHeading(c.text) ||
          command.test(c.text) ||
          !!(c.headingId && command.test(byId.get(c.headingId)?.text ?? ''))
        )
      })
    )
      return false
    // Reject promotions of a conflict, exclusion, later task or contextual example.
    // A model-only task must stay open for review until supported by local evidence.
    if (!known || known.status !== 'Confirmed' || known.role !== s.role) return false
    if (!s.sourceIds.every((id) => known.sourceIds.includes(id))) return false
    if (known.flags.includes('correction') && !s.sourceIds.includes(known.sourceIds.at(-1)!)) return false
    return true
  })
}
export function parseResponse(value: unknown, request: WireRequest) {
  const result = sharedParseResponse(request, value)
  return result && validSuggestions(result.suggestions, request) ? result : null
}
