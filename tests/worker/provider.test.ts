import { describe, expect, it } from 'vitest'
import { modelInput, parseModel } from '../../worker/provider'
import type { ReviewRequest } from '../../src/contracts'

const request: ReviewRequest = {
  version: 1,
  requestId: 'provider_test_1',
  revision: 1,
  consent: true,
  clauses: [{ id: 'S1', headingId: null, text: 'Build an astronomy website.' }],
}
const row = {
  key: 'website',
  label: 'Build an astronomy website',
  status: 'Confirmed',
  role: 'task',
  sourceIds: ['S1'],
  flags: [],
  question: null,
}
const envelope = (suggestion: Record<string, unknown>) => ({
  choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ suggestions: [suggestion] }) } }],
})
describe('Gemma provider status contract', () => {
  it('explicitly tells the model the case-sensitive status and role enums', () => {
    const input = modelInput(request)
    expect(input.messages[0].content).toContain('"Confirmed", "Unclear", and "Missing"')
    expect(input.messages[0].content).toContain('"task", "constraint", "excluded", "later", and "open"')
    expect(input.messages[0].content).toContain('case-sensitive JSON string')
    expect(input.messages[0].content).toContain('question is JSON null')
    expect(JSON.parse(input.messages[1].content)).toEqual({ clauses: request.clauses })
  })
  it('accepts a contract-valid status with grounded evidence', () => {
    expect(parseModel(envelope(row), request)).toEqual([row])
  })
  it.each(['confirmed', 'CONFIRMED', 'task', 'explicit', 1, null, undefined])(
    'continues to reject a status outside the agreed enum (%s)',
    (status) => expect(parseModel(envelope({ ...row, status }), request)).toBeNull(),
  )
})
