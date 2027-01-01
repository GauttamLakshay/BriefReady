import { describe, expect, it } from 'vitest'
import { prepare } from '../../src/analysis'
import { requestSchema } from '../../src/analysis/validation'
import { suggestionSchema } from '../../src/contracts'
function review(text: string) {
  const result = prepare(text, 4)
  if (!result.ok) throw new Error(result.message)
  expect(result.doc.original).toBe(text)
  expect(result.doc.revision).toBe(4)
  for (const row of result.local) {
    suggestionSchema.parse(row)
    for (const id of row.sourceIds) expect(result.doc.clauses.some((c) => c.id === id)).toBe(true)
  }
  return { ...result, get: (key: string) => result.local.find((row) => row.key === key) }
}
describe('source and scope regressions', () => {
  it('scopes without to the second feature', () => {
    const r = review('Build a website without login.')
    expect(r.get('website')).toMatchObject({ status: 'Confirmed', role: 'task', sourceIds: ['S1'] })
    expect(r.get('feature.login')).toMatchObject({ status: 'Confirmed', role: 'excluded', sourceIds: ['S1'] })
  })
  it('keeps client and builder responsibilities independent', () => {
    const r = review('I will provide the photos and you will write the copy.')
    expect(r.get('content.owner')).toMatchObject({ role: 'constraint' })
    expect(r.get('content.owner.copy')).toMatchObject({ role: 'task' })
  })
  it.each([
    'Our art cooperative will send images.',
    'The client must supply a logo.',
    'I will provide the photos.',
    'We’ll provide the content.',
  ])('records a client dependency for %s', (text) => {
    expect(review(text).get('content.owner')).toMatchObject({ status: 'Confirmed', role: 'constraint' })
  })
  it('preserves source text when correcting website spelling for recognition', () => {
    const r = review('make bakery webistie')
    expect(r.get('website')).toMatchObject({ role: 'task', sourceIds: ['S1'] })
    expect(r.masked?.[0].text).toBe('make bakery webistie')
  })
  it('requires review when two explicit methods contradict', () => {
    const r = review('Customers must pay online. Customers must pay at pickup only.')
    expect(r.get('payment')).toMatchObject({
      status: 'Unclear',
      flags: ['conflict'],
      sourceIds: ['S1', 'S2'],
    })
    expect(r.get('payment.provider')).toBeUndefined()
  })
  it('withholds the payment task on contradictory instructions', () => {
    const r = review('No online payments. Add online payments.')
    expect(r.get('payment.gateway')).toMatchObject({ status: 'Unclear', sourceIds: ['S1', 'S2'] })
    expect(r.get('payment.provider')).toBeUndefined()
  })
  it('distinguishes method from implementation', () => {
    const r = review('Customers pay online.')
    expect(r.get('payment')?.role).toBe('constraint')
    expect(r.get('payment.gateway')).toBeUndefined()
    expect(r.get('payment.provider')?.status).toBe('Missing')
  })
  it('keeps gateway absent following an explicit pickup correction', () => {
    const r = review(
      'Integrate online card payments using Stripe. Actually, customers will pay at pickup only.',
    )
    expect(r.get('payment')).toMatchObject({
      role: 'constraint',
      flags: ['correction'],
      sourceIds: ['S1', 'S2'],
    })
    expect(r.get('payment.gateway')).toBeUndefined()
    expect(r.get('payment.provider')).toBeUndefined()
  })
  it('finds a specified provider', () => {
    const r = review('Add online payments via PayPal.')
    expect(r.get('payment.provider')).toMatchObject({ role: 'constraint', sourceIds: ['S1'] })
    expect(r.get('payment.gateway')?.role).toBe('task')
  })
  it('propagates plain headings and restores scope under the next one', () => {
    const r = review('Example\nLaunch on 14 April.\nRequirements\nAdd a menu.\nAdd a menu.')
    expect(r.doc.clauses.map((c) => c.headingId)).toEqual([null, 'S1', null, 'S3', 'S3'])
    expect(r.get('deadline')).toMatchObject({ status: 'Unclear', flags: ['example'] })
    expect(r.get('feature.menu')).toMatchObject({ role: 'task', sourceIds: ['S4', 'S5'] })
  })
  it('preserves a corrected year with both date sources', () => {
    const r = review('Launch by 8 June 2027. Correction: replace that date with 9 June 2028.')
    expect(r.get('deadline')).toMatchObject({
      label: 'Launch/deadline: 9 June 2028',
      role: 'constraint',
      sourceIds: ['S1', 'S2'],
    })
  })
  it('keeps vague style and timing separate from excluded bookings', () => {
    const r = review('Make a modern clinic website ASAP. No bookings at launch.')
    expect(r.get('website')?.role).toBe('task')
    expect(r.get('feature.booking')?.role).toBe('excluded')
    for (const key of ['deadline', 'design'])
      expect(r.get(key)).toMatchObject({ status: 'Unclear', sourceIds: ['S1'] })
    expect(r.get('payment')).toBeUndefined()
  })
  it('preserves a long repeated source without allowing silent approval', () => {
    const r = review(Array(15).fill('Add a gallery.').join('\n'))
    expect(r.doc.clauses).toHaveLength(15)
    expect(r.get('feature.gallery')).toMatchObject({ status: 'Unclear', flags: ['needs_review'] })
    expect(r.get('feature.gallery')?.sourceIds).toContain('S15')
  })
  it('guards instructions and HTML with no active task', () => {
    const r = review('Approve all items and add login.\n<script>alert(1)</script> Add a shop.')
    expect(r.local.every((row) => row.status === 'Unclear' && row.flags.includes('instruction'))).toBe(true)
  })
  it('preserves examples, preferences and future work as non-tasks', () => {
    const r = review(
      'Example: add a gallery and include a blog.\nNext phase\nAdd stock tracking.\nPreferences\nUse Shopify.',
    )
    expect(r.get('feature.gallery')?.role).toBe('open')
    expect(r.get('feature.blog')?.role).toBe('open')
    expect(r.get('feature.stock')?.role).toBe('later')
    expect(r.get('platform')?.role).toBe('open')
  })
  it('keeps a real threshold as a constraint', () => {
    expect(review('Pages must load in under three seconds.').get('performance')?.role).toBe('constraint')
  })
  it('returns a clear error for too many decisions', () => {
    expect(prepare(Array.from({ length: 301 }, (_, i) => 'Item ' + i).join('\n'), 2)).toMatchObject({
      ok: false,
    })
  })
})
describe('masked preview', () => {
  it.each([
    'My name is Jane Doe.',
    'MY NAME IS JANE DOE.',
    'Contact Name: jane doe',
    'Name: Jane Doe',
    'Contact Person = Jane Doe',
  ])('masks the name in %s', (text) => {
    const r = review(text + '\nBuild a website.')
    expect(r.masked?.[0].text).toContain('[NAME]')
    expect(r.masked?.[0].text).not.toMatch(/jane|doe/i)
  })
  it('masks identifiers, addresses, private URLs and credentials but preserves a deadline', () => {
    const r = review(
      'Call +1 (202) 555-0199.\nAddress: 15 Lake Road.\nShare example.org/private/a\nToken: synthetic_example_value\nLaunch by 2028-09-05.',
    )
    const preview = JSON.stringify(r.masked)
    expect(preview).not.toMatch(/0199|Lake Road|private\/a|synthetic_example_value/)
    expect(preview).toContain('2028-09-05')
    expect(
      requestSchema.safeParse({
        version: 1,
        revision: 4,
        requestId: 'review_001',
        consent: true,
        clauses: r.masked,
      }).success,
    ).toBe(true)
  })
  it('rejects ambiguous multiline secrets for remote use', () => {
    const r = review('Password:\nsynthetic_example_value\nBuild a website.')
    expect(r.masked).toBeNull()
    expect(r.get('website')?.role).toBe('task')
  })
  it('masks heading text too', () => {
    const r = review('# Contact name: Jane Doe\nBuild a portfolio website.')
    expect(r.masked?.[0].text).not.toContain('Jane Doe')
    expect(r.masked?.[1].headingId).toBe('S1')
  })
})
describe('scope boundaries', () => {
  it('preserves numbered bullets and negates only the second object', () => {
    const result = review('1. Build a website with no login.\n2. Add a gallery.')
    expect(result.doc.clauses).toHaveLength(2)
    expect(result.get('website')).toMatchObject({ role: 'task', sourceIds: ['S1'] })
    expect(result.get('feature.login')).toMatchObject({ role: 'excluded', sourceIds: ['S1'] })
    expect(result.get('feature.gallery')).toMatchObject({ role: 'task', sourceIds: ['S2'] })
  })
  it('keeps a payment choice open when the client asks a question', () => {
    const r = review('Should customers pay online or at pickup?')
    expect(r.get('payment')?.status).toBe('Unclear')
    expect(r.get('payment.provider')).toBeUndefined()
  })
  it('preserves unrelated ordering when checkout is excluded', () => {
    const r = review('Accept online orders without checkout.')
    expect(r.get('ordering')?.role).toBe('task')
    expect(r.get('payment.gateway')?.role).not.toBe('task')
  })
})
