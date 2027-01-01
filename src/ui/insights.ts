import type { Decision, Row, View } from '../contracts'
import { prepare } from '../analysis'
import { start, view as reviewView } from '../review'

export function clarity(items: Row[]) {
  const counts = { confirmed: 0, unclear: 0, missing: 0 }
  for (const { finding, needsCheck } of items) {
    if (finding.status === 'Missing') counts.missing++
    else if (finding.status === 'Unclear' || needsCheck) counts.unclear++
    else counts.confirmed++
  }
  return { ...counts, total: items.length, score: items.length ? Math.round(100 * (counts.confirmed + counts.unclear / 2) / items.length) : 0 }
}

export function initialClarity(original: string) {
  const prepared = prepare(original, 1)
  return prepared.ok ? clarity(reviewView(start(prepared.doc, prepared.local)).items) : clarity([])
}

const guidance: Record<string, { priority: 'High' | 'Medium'; impact: string; drafts: string[] }> = {
  'records.fields': { priority: 'High', impact: 'The database structure and forms depend on the required record fields.', drafts: ['List the exact required fields, marking each as required or optional: …'] },
  'records.access': { priority: 'High', impact: 'Unclear permissions can expose student information or allow unauthorized edits.', drafts: ['For each role, specify permitted actions and which records are visible: …'] },
  'records.privacy': { priority: 'High', impact: 'Security and data-handling requirements affect architecture and release readiness.', drafts: ['Confirm applicable privacy requirements, consent, security controls and responsible owner: …'] },
  'records.lifecycle': { priority: 'High', impact: 'Import, backup and retention choices affect migration effort and recovery.', drafts: ['Specify data sources, backup/recovery expectations, retention period and deletion process: …'] },
  payment: { priority: 'High', impact: 'The payment method changes checkout scope, integration effort and testing.', drafts: ['Customers will pay at pickup.', 'Customers will pay online.', 'Customers can pay online or at pickup.'] },
  'payment.provider': { priority: 'High', impact: 'The provider determines the integration, account requirements and supported flows.', drafts: ['Use [provider]; [owner] will supply the merchant account and access.'] },
  fulfilment: { priority: 'High', impact: 'Delivery and pickup require different order information and workflows.', drafts: ['Pickup only: specify collection location and times.', 'Delivery: specify service areas, fees and delivery times.'] },
  deadline: { priority: 'High', impact: 'Without a target date, scheduling, milestones and trade-offs are uncertain.', drafts: ['Target launch: [date]. Review milestones: [dates].'] },
  'content.owner': { priority: 'Medium', impact: 'Missing content or unclear ownership can delay page completion.', drafts: ['The client will supply [assets] by [date].', 'The builder will create [assets]; the client will approve them by [date].'] },
  acceptance: { priority: 'High', impact: 'Without agreed acceptance tests, both sides may disagree on when work is complete.', drafts: ['The project is complete when [observable tests] pass and [reviewer] signs off.'] },
  design: { priority: 'Medium', impact: 'Unclear visual expectations can cause repeated design revisions.', drafts: ['Follow [reference], use [brand guidelines], and approve [design milestone].'] },
  performance: { priority: 'Medium', impact: 'Unmeasurable performance goals make testing and sign-off subjective.', drafts: ['Measure [metric] on [device/network]; success means [threshold].'] },
  pages: { priority: 'High', impact: 'The page list affects deliverables, content and estimation.', drafts: ['Include these pages: [list]. Exclude: [list].'] },
}
export function questionInsight(d: Decision, view: View) {
  const base = guidance[d.key] ?? (d.key.startsWith('content.owner.') ? guidance['content.owner'] : undefined)
  const affected = view.items.filter(r => r.dependsOn.includes(d.key)).map(r => r.finding.label)
  return {
    priority: d.flags.includes('conflict') || affected.length ? 'High' : base?.priority ?? 'Medium',
    impact: (d.flags.includes('conflict') ? 'Conflicting source statements need a single controlling decision. ' : '') + (base?.impact ?? 'The scope or implementation cannot be estimated confidently until this decision is clarified.'),
    affected,
    drafts: base?.drafts ?? ['Confirm the exact requirement, any exclusions, and who will approve it: …'],
  }
}

const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]+$/, '')
function evidence(view: View, ids: string[]) {
  return ids.flatMap(id => {
    const c = view.doc.clauses.find(c => c.id === id)
    const reply = view.replies.find(r => r.id === id)
    return c ? [view.doc.original.slice(c.start, c.end)] : reply ? [reply.text] : []
  })
}
export function scopeChanges(current: View, message: string) {
  const p = prepare(message, 1)
  if (!p.ok) return { error: p.message, changes: [] }
  const changes = p.local.filter(d => d.status !== 'Missing').map(d => {
    const previous = current.items.find(r => r.finding.key === d.key && !d.key.startsWith('context.') && !d.key.startsWith('constraint.'))
    const source = p.doc.clauses.filter(c => d.sourceIds.includes(c.id)).map(c => p.doc.original.slice(c.start, c.end)).join(' ')
    const same = previous && previous.finding.role === d.role && evidence(current, previous.finding.sourceIds).some(t => normalize(t) === normalize(source))
    const state = d.status === 'Unclear' ? 'Needs clarification' : !previous ? 'Potential new scope' : same ? 'Same wording' : 'Potential change'
    return { label: d.label, source, state, previous: previous?.finding.label, approved: previous?.approved ?? false }
  })
  return { error: '', changes }
}

export function completionCriteria(view: View) {
  return view.items.filter(r => r.approved).map(r => {
    const d = r.finding
    const tests: Record<string, string> = {
      website: 'Review agreed pages and navigation against the approved requirements.',
      'feature.student_records': 'Using synthetic records, verify agreed record operations and role permissions.',
      ordering: 'Complete a test order using the agreed ordering workflow.',
      'payment.gateway': 'Verify success and failure paths using test-mode payments.',
      'feature.login': 'Verify agreed sign-in and access restrictions with test accounts.',
    }
    return {
      id: JSON.stringify([view.doc.revision, d.key, d.label, d.sourceIds, evidence(view, d.sourceIds), r.dependsOn.map(key => view.items.find(row => row.finding.key === key)?.finding)]),
      label: d.label, text: tests[d.key] ?? 'Demonstrate this deliverable against its agreed requirements and record the reviewer’s sign-off.',
    }
  })
}
export function withCompletion(view: View, accepted: Set<string>): View {
  const lines = completionCriteria(view).filter(c => accepted.has(c.id)).map(c => '- ' + c.label + ': ' + c.text)
  return lines.length ? { ...view, copy: { ...view.copy, brief: [view.copy.brief, 'Reviewer-selected acceptance checks (not yet verified)\n' + lines.join('\n')].filter(Boolean).join('\n\n') } } : view
}
