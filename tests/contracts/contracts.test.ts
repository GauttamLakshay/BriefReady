import { describe, expect, it } from 'vitest'
import { decisionSchema, failureSchema, parseResponse, requestSchema } from '../../src/contracts'
import api from '../../docs/plan/review.openapi.json'
import state from '../../docs/plan/workspace.schema.json'
import raw from '../../docs/plan/examples/request.json'
import response from '../../docs/plan/examples/response.json'
import invalid from '../../docs/plan/examples/rejections.json'
import initial from '../../docs/plan/examples/first-view.json'
import revised from '../../docs/plan/examples/revised-view.json'

describe('review v1', () => {
  const request = requestSchema.parse(raw)
  it('accepts the shared request, response and local evidence', () => {
    expect(parseResponse(request, response)).toEqual(response)
    for (const view of [initial,revised]) {
      for (const row of view.items) decisionSchema.parse(row.finding)
    }
  })
  it('keeps both specifications aligned', () => {
    expect(api.components.schemas.Suggestion).toEqual(state.$defs.Suggestion)
    for (const [status, result] of Object.entries(api.paths['/api/review'].post.responses)) {
      if (status !== '200') failureSchema.parse(result.content['application/json'].example)
    }
  })
  it.each(invalid)('discards $case', item => {
    expect(parseResponse(request, item.candidateResponse)).toBeNull()
  })
  it('rejects unconsented, duplicated, oversized and extra fields', () => {
    for (const change of [{consent:false},{clauses:[raw.clauses[0],raw.clauses[0]]},
      {clauses:[{...raw.clauses[0],text:'a'.repeat(6001)}]},{original:'private'}]) {
      expect(requestSchema.safeParse({...raw,...change}).success).toBe(false)
    }
  })
})
