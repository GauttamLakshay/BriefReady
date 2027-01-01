import { describe, expect, it } from 'vitest'
import { prepare } from '../../src/analysis'
import * as engine from '../../src/review'
import { clarity, completionCriteria, initialClarity, questionInsight, scopeChanges, withCompletion } from '../../src/ui/insights'

function review(original: string) {
  const p = prepare(original, 1)
  if (!p.ok) throw Error(p.message)
  return engine.start(p.doc, p.local)
}

describe('local project intelligence', () => {
  it('extracts the requested student storage task and asks specific open decisions even without AI', () => {
    const original = 'i want you to create a website for school i want you to store all the record of the student'
    const v = engine.view(review(original))
    expect(v.items.find(r => r.finding.key === 'feature.student_records')?.finding).toMatchObject({status:'Confirmed', role:'task', sourceIds:['S1']})
    for (const key of ['records.fields', 'records.access', 'records.privacy', 'records.lifecycle']) {
      expect(v.questionKeys).toContain(key)
      const d = v.items.find(r => r.finding.key === key)!.finding
      expect(d.status).toBe('Missing')
      expect(questionInsight(d, v).priority).toBe('High')
    }
    expect(v.questionKeys.slice(0,3).every(k => k.startsWith('records.'))).toBe(true)
    expect(v.checklistKeys).toEqual([])
  })
  it('does not propose record management gaps for exclusions, examples or permission-only statements', () => {
    for (const original of ['Build a website without student records.', 'Example: manage student records.', 'Teachers may view student records.', 'Teachers cannot view student records.']) {
      const v = engine.view(review(original))
      expect(v.items.some(r => r.finding.key === 'feature.student_records' && r.finding.role === 'task')).toBe(false)
      expect(v.questionKeys).not.toContain('records.lifecycle')
    }
  })
  it('detects opposite access rules without negating the requested record management task', () => {
    const v = engine.view(review('Store student records. Teachers can view student records. Teachers cannot view student records.'))
    expect(v.items.find(r => r.finding.key === 'feature.student_records')?.finding).toMatchObject({status: 'Confirmed', role: 'task'})
    expect(v.items.find(r => r.finding.key === 'records.access')?.finding).toMatchObject({status:'Unclear', flags:['conflict'], sourceIds:['S2','S3']})
    expect(v.items.some(r=>r.finding.key==='website')).toBe(false)
  })
  it('calculates a transparent dynamic score after a real reply, not an approval', () => {
    const s = review('Build a school website. Store student records.')
    const first = engine.view(s)
    expect(clarity(first.items)).toEqual(initialClarity(first.doc.original))
    const approved = engine.reduce(s, {type:'APPROVE', key:'website'})
    expect(clarity(engine.view(approved).items)).toEqual(clarity(first.items))
    const after = engine.view(engine.reduce(approved, {type:'ANSWER', key:'records.fields', text:'Name and enrollment ID.', role:'constraint', choice:null, replaces:null}))
    expect(clarity(after.items).score).toBeGreaterThan(clarity(first.items).score)
    expect(after.copy.brief).toContain('Name and enrollment ID.')
  })
  it('highlights actual conflicts and does not alter the scope during a change check', () => {
    const s = review('Build a website. Launch by 2027-02-01. Launch by 2027-03-01.')
    const v = engine.view(engine.reduce(s, {type:'APPROVE', key:'website'}))
    const d = v.items.find(r=>r.finding.key==='deadline')!.finding
    expect(d.flags).toContain('conflict')
    expect(questionInsight(d, v).priority).toBe('High')
    const result = scopeChanges(v, 'Build a website. Add a chatbot. Launch by 2027-04-01.')
    expect(result.changes).toEqual(expect.arrayContaining([
      expect.objectContaining({state:'Same wording', approved:true}),
      expect.objectContaining({state:'Potential new scope'}),
      expect.objectContaining({state:'Potential change'}),
    ]))
    expect(v.checklistKeys).toEqual(['website'])
    expect(scopeChanges(v, ' ').error).not.toBe('')
  })
  it('only includes selected unverified completion checks for currently approved tasks', () => {
    const s = review('Build a website. Store student records.')
    expect(completionCriteria(engine.view(s))).toEqual([])
    const approved = engine.reduce(s, {type:'APPROVE', key:'feature.student_records'})
    const v = engine.view(approved)
    const criteria = completionCriteria(v)
    expect(criteria).toHaveLength(1)
    expect(withCompletion(v,new Set()).copy.brief).toBe(v.copy.brief)
    const accepted = new Set([criteria[0].id])
    const result = withCompletion(v, accepted)
    expect(result.copy.brief).toContain('not yet verified')
    expect(result.copy.checklist).toBe(v.copy.checklist)
    expect(withCompletion(engine.view(engine.reduce(approved,{type:'REVOKE',key:'feature.student_records'})),accepted).copy.brief).not.toContain('Reviewer-selected')
  })
})
