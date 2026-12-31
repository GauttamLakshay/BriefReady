import { z } from 'zod'

const natural = z.number().int().positive()
const source = z.string().regex(/^S[1-9][0-9]{0,3}$/)
const reply = z.string().regex(/^R[1-9][0-9]{0,3}$/)
const key = z.string().regex(/^[a-z][a-z0-9_.-]{0,47}$/)
const text = (limit: number) => z.string().regex(/\S/).refine(s => Array.from(s).length <= limit)
const unique = (items: string[]) => new Set(items).size === items.length
const flag = z.enum(['vague','conditional','example','conflict','history','preference','correction','instruction','needs_review'])
const closedRole = z.enum(['task','constraint','excluded','later'])

function finding(ids: z.ZodType<string>) {
  const common = { key, label: text(160), flags: z.array(flag).max(9).refine(unique) }
  const sourceIds = z.array(ids).min(1).max(12).refine(unique)
  return z.discriminatedUnion('status', [
    z.strictObject({ ...common, status: z.literal('Confirmed'), role: closedRole, sourceIds, question: z.null() }),
    z.strictObject({ ...common, status: z.literal('Unclear'), role: z.literal('open'), sourceIds, question: text(240) }),
    z.strictObject({ ...common, status: z.literal('Missing'), role: z.literal('open'), sourceIds: z.array(ids).length(0), question: text(240) }),
  ])
}

export const suggestionSchema = finding(source)
export const decisionSchema = finding(z.union([source, reply]))
export const maskedClauseSchema = z.strictObject({ id: source, headingId: source.nullable(), text: text(6000) })
const envelope = { version: z.literal(1), requestId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/), revision: natural }
export const requestSchema = z.strictObject({
  ...envelope, consent: z.literal(true), clauses: z.array(maskedClauseSchema).min(1).max(80)
}).refine(({ clauses }) => {
  const seen = new Set<string>()
  let length = 0
  return clauses.every(({id,headingId,text}, index) => {
    length += Array.from(text).length
    if (id !== 'S' + (index+1) || (headingId && !seen.has(headingId)) || length > 6000) return false
    seen.add(id)
    return true
  })
})

export const responseSchema = z.strictObject({
  ...envelope, suggestions: z.array(suggestionSchema).max(40)
}).refine(r => unique(r.suggestions.map(item => item.key)))

export const failureSchema = z.strictObject({
  version: z.literal(1),
  code: z.enum(['BAD_REQUEST','FORBIDDEN','METHOD','TOO_LARGE','MEDIA_TYPE','RATE_LIMIT','INVALID_MODEL','UNAVAILABLE','TIMEOUT'])
})
export type Failure = z.infer<typeof failureSchema>
export type ReviewRequest = z.infer<typeof requestSchema>
export type ReviewResponse = z.infer<typeof responseSchema>
export type MaskedClause = z.infer<typeof maskedClauseSchema>
export type Suggestion = z.infer<typeof suggestionSchema>
export type Decision = z.infer<typeof decisionSchema>

// ID membership and request correlation require the original envelope.
export function parseResponse(request: ReviewRequest, raw: unknown): ReviewResponse | null {
  const parsed = responseSchema.safeParse(raw)
  if (!parsed.success) return null
  const data = parsed.data
  if (data.requestId !== request.requestId || data.revision !== request.revision) return null
  const ids = new Set(request.clauses.map(c => c.id))
  return data.suggestions.every(s => s.sourceIds.every(id => ids.has(id))) ? data : null
}

export interface Clause { id: string; start: number; end: number; headingId: string | null }
export interface Document { revision: number; original: string; clauses: Clause[] }
export interface Row { finding: Decision; approved: boolean; canApprove: boolean; dependsOn: string[]; needsCheck: boolean }
export interface Reply { id: string; key: string; text: string; replaces: string | null }
export interface View {
  doc: Document
  mode: 'local' | 'pending' | 'assisted' | 'fallback'
  notice: string | null
  items: Row[]
  questionKeys: string[]
  checklistKeys: string[]
  replies: Reply[]
  suggestions: string[]
  showComparison: boolean
  copy: { brief: string; checklist: string; questions: string }
}
export type Prepared =
  | { ok: false; message: string }
  | { ok: true; doc: Document; local: Suggestion[]; masked: MaskedClause[] | null; maskNotice: string | null }
type ErrorCode = Failure['code'] | 'NETWORK' | 'CANCELLED'
export type AnalysisResult = { ok: true; data: ReviewResponse } | { ok: false; code: ErrorCode }
type Pending = Pick<ReviewRequest, 'requestId' | 'revision'>
export type ReviewEvent =
  | ({ type: 'AI_BEGIN' } & Pending)
  | ({ type: 'AI_OK'; suggestions: Suggestion[] } & Pending)
  | ({ type: 'AI_FAIL'; code: ErrorCode } & Pending)
  | { type: 'APPROVE' | 'REVOKE'; key: string }
  | { type: 'EDIT'; key: string; label: string }
  | { type: 'REVIEW'; item: Decision }
  | { type: 'QUESTION_EDIT'; key: string; question: string }
  | { type: 'MOVE'; key: string; direction: 'up' | 'down' }
  | { type: 'ANSWER'; key: string; text: string; replaces: string | null;
      choice: 'online' | 'pickup' | 'both' | 'other' | 'open' | null; role: Decision['role'] }
