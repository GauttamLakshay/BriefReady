import type { Document as ReviewDocument, MaskedClause } from '../contracts/index'

// Patterns are intentionally limited to obvious signals. Manual review of the
// current preview is still required before consent. Never retain a redaction map.
const patterns: [RegExp, string][] = [
  [/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi, '[LINK]'],
  [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[EMAIL]'],
  [/\b(?:[\w-]+\.)+(?:com|net|org|in|io|dev|app|co|me)\/[^\s<>"']*/gi, '[LINK]'],
  [/\b(?:authorization\s*:\s*)?bearer\s+[a-z\d._~+\/-]+=*/gi, '[CREDENTIAL]'],
  [
    /\b(?:api[_ -]?key|access[_ -]?token|token|password|secret)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,"';]+)/gi,
    '[CREDENTIAL]',
  ],
  [
    /\b(?:sk-[A-Za-z0-9_-]{12,}|github_pat_[\w-]{15,}|gh[pousr]_[A-Za-z0-9_]{15,}|AKIA[A-Z0-9]{16}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g,
    '[TOKEN]',
  ],
  [
    /\b(?:my name is|(?:contact |client |full )?name\s*[:=]|contact person\s*[:=])\s*(?:[\p{L}][\p{L}'’-]*)(?:[ \t]+(?!(?:and|or|from|at|with|for|please|we|i|need|want|would|will|can|build|create|launch|by|on|email|phone)\b)[\p{L}][\p{L}'’-]*){0,4}/giu,
    '[NAME]',
  ],
  [/\b(?:home |postal |billing |street |shipping )?address\s*[:=]\s*[^;\r\n.]+/gi, '[ADDRESS]'],
  [
    /\b\d+[a-z]?\s+(?:[\p{L}'’-]+\s+){1,5}(?:street|st|road|rd|avenue|ave|lane|ln|drive|boulevard|blvd)\b/giu,
    '[ADDRESS]',
  ],
  [
    /(?<![\p{L}\d])(?:\+?\d{1,3}[ .-]?)?\(\d{2,4}\)[ .-]?\d(?:[ .-]?\d){6,10}(?![\p{L}\d])/gu,
    '[PHONE_OR_ID]',
  ],
  [
    /(?<![\p{L}\d])(?:\+\d{1,3}[ .-]?)?(?:\(\d{2,4}\)[ .-]?)?\d(?:[ .-]?\d){8,15}(?![\p{L}\d])/gu,
    '[PHONE_OR_ID]',
  ],
  [/\b(?:call|mobile|phone|tel|whatsapp)\s*[:=]?\s*\+?\d(?:[ .()-]?\d){6,15}\b/gi, '[PHONE_OR_ID]'],
]
export function maskText(text: string): string {
  let result = text
  for (const [re, tag] of patterns) result = result.replace(re, tag)
  return result
}
export function hasObviousPrivate(text: string): boolean {
  return (
    maskText(text) !== text ||
    /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:secret|password|token|api[_ -]?key)\s*[:=]\s*$/i.test(text)
  )
}
export function maskDocument(doc: ReviewDocument): MaskedClause[] | null {
  if (doc.clauses.length > 80) return null
  const masked = doc.clauses.map((c) => ({
    id: c.id,
    headingId: c.headingId,
    text: maskText(doc.original.slice(c.start, c.end)),
  }))
  if (masked.some((c) => hasObviousPrivate(c.text))) return null
  return masked.reduce((n, c) => n + Array.from(c.text).length, 0) <= 6000 ? masked : null
}
