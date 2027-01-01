import { describe, expect, it } from 'vitest'
import { prepare } from '../../src/analysis'
import cases from '../data/BriefReady-Test-Cases.json'

// The published regression pairs have one focus each. Only tests read the
// reference data. This checks extraction, not final approval or UI behavior.
const focusKeys = [
  'payment.gateway',
  'deadline',
  'feature.stock',
  'content.owner',
  'feature.tracking',
  'payment',
  'deadline',
  'feature.login',
  'performance',
  'feature.chat',
  'platform',
  'feature.booking',
]
describe('Published extraction cases', () => {
  for (const [index, pair] of cases.pairs.entries()) {
    for (const item of pair.cases) {
      it(pair.distinction + ' / ' + item.id, () => {
        const result = prepare(item.request, 1)
        if (!result.ok) throw Error('Could not analyse the published request')
        const finding = result.local.find((entry) => entry.key === focusKeys[index])
        if (!finding) throw Error('Missing focused finding')
        expect(finding.status).toBe(item.expected.status)
        expect(finding.role).toBe(item.expected.role)
        expect(finding.sourceIds).toEqual(item.expected.sourceIds)
        expect(
          finding.sourceIds.map((id) => {
            const span = result.doc.clauses.find((c) => c.id === id)
            if (!span) throw Error('Missing source span')
            return result.doc.original.slice(span.start, span.end)
          }),
        ).toEqual(item.expected.quotes)
        if (finding.role === 'open') expect(finding.question).toMatch(/\?$/)
        else expect(finding.question).toBeNull()
      })
    }
  }
})
