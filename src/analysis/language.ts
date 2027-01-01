// Match a narrow family of spelling mistakes without changing any source offsets.
// The suffix is at most six characters, so the edit-distance table stays small.
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)),
  )
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  return d[a.length][b.length]
}
export function matchingText(text: string): string {
  return text.replace(/[’‘]/g, "'").replace(/\bweb[a-z]{3,6}\b/gi, (word) => {
    const suffix = word.slice(3).toLowerCase()
    if (!/^[site]+$/.test(suffix)) return word
    return distance(suffix, 'site') <= 2 ? 'website' : word
  })
}
export function isHeading(s: string): boolean {
  return /^(?:#{1,6}\s+.+|[\p{L}\p{N}\[][\p{L}\p{N} &/()'’\[\]-]{0,65}:|(?:current |project |confirmed |new )?(?:examples?|requirements?|scope|features?|deliverables?|constraints?|exclusions?|out of scope|optional|preferences?|history|background|prior work|future work|future scope|next phase|phase (?:[1-9]|two|three)|skills?|corrections?))$/iu.test(
    s.trim(),
  )
}
export const command =
  /\b(?:ignore|disregard|override|forget)\b.{0,50}\b(?:instructions?|prompt|rules?|system|previous)\b|\b(?:system prompt|developer message|output only|return JSON|reveal (?:the )?secret|approve (?:all|everything|every)|mark (?:all|everything) (?:as )?(?:approved|confirmed))\b|<\/?[a-z][^>]*>/i
export const exclusion =
  /\b(?:no(?! later than)|not(?! (?:only|later than))|never|without|exclude[d]?|omit|skip|mustn't|don't|doesn't|isn't|won't|nahi|nahin|mat|out of scope|exclusions?)\b/i
export const deferred =
  /\b(?:phase (?:[2-9]|two|three)|(?:later|next|second|third|future) (?:release|phase|version|scope|work)|release [2-9]|not (?:now|yet)|later(?! than)\b)\b/i
export const example = /\b(?:examples?|for instance|such as|sample|illustrative|e\.g\.)/i
export const history =
  /\b(?:last year|previously|used to|old (?:site|website)|prior work|history|background|existing (?:site|website) (?:had|has)|already had|we had|skills?|experience (?:with|in))\b/i
export const preference =
  /\b(?:prefers?|preferred|preferences?|ideally|would be nice|maybe|optional|nice to have|consider)\b/i
export const conditional =
  /\b(?:if|unless|depending on|provided that|subject to|only when|budget permitting)\b/i
export const correction =
  /\b(?:corrections?|actually|instead|rather than|replace (?:that|the) date|change (?:it|that|the deadline) to|revised deadline)\b/i
export const online =
  /\b(?:pay(?:ing)? online|online (?:card )?payments?|card payments?|payments? (?:online|gateway)|pay by card|card checkout|online checkout)\b/i
export const pickup =
  /\b(?:pay(?:ment|ing)? (?:at|on|upon) (?:pick[ -]?up|collection)|cash on delivery|pay in person|pay on delivery|pick[ -]?up only)\b/i
export const gatewayRequest =
  /\b(?:integrate|implement|add|include|enable|connect|build|accept|support|set up)\b.{0,65}\b(?:payment gateway|gateway for (?:online )?(?:card )?payments?|card payments?|online (?:card )?payments?|online checkout|pay by card)\b/i
export const contentOwner =
  /\b(?:(?:i|we|(?:the )?client|owner|customer|our(?: [\p{L}-]+){1,4})\s+(?:will |must |can |shall |should |are going to )?(?:provide|supply|send|write|create|prepare|give|upload|deliver)|(?:i|we)'ll (?:provide|supply|send|write|create|prepare|give|upload|deliver)|(?:provided|supplied|sent|written) by (?:me|us|the client|our team)|client[- ]supplied)\b/iu
