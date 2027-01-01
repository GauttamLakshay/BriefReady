import type { Prepared } from '../contracts/index'
import { splitClauses, extractLocal } from './local'
import { maskDocument } from './mask'
export { analyse } from './remote'
export type { MaskedClause } from '../contracts/index'
export function prepare(original: string, revision: number): Prepared {
  if (typeof original !== 'string' || !original.trim())
    return { ok: false, message: 'Paste the client’s message or try the example.' }
  if (Array.from(original).length > 6000)
    return {
      ok: false,
      message: 'This review accepts up to 6,000 characters. Shorten the request and try again.',
    }
  if (!Number.isSafeInteger(revision) || revision < 1)
    return { ok: false, message: 'Invalid review revision.' }
  const doc = { original, revision, clauses: splitClauses(original) }
  const local = extractLocal(doc)
  if (local.length > 300) {
    return {
      ok: false,
      message: 'Too many findings for one review. Copy your text and review it in smaller sections.',
    }
  }
  const masked = maskDocument(doc)
  return {
    ok: true,
    doc,
    local,
    masked,
    maskNotice: masked
      ? 'Review every masked clause before consenting. Automatic masking may miss names or sensitive details.'
      : 'A safe preview could not be prepared within the AI limits. Local review is still available.',
  }
}
