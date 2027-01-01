import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
const approve = (p: Page, name: RegExp) => p.getByRole('checkbox', { name }).click()
const output = (p: Page) => p.locator('.brief .output')

async function start(p: Page) {
  await p.goto('/')
  await click(p, 'Use an example')
  await click(p, 'Analyze request')
  await expect(p.getByRole('checkbox', { name: /Approve .*website/ })).toBeEnabled()
}
async function reply(p: Page, text: string, method?: 'online' | 'pickup', replace = false) {
  await p.locator('#reply').fill(text)
  if (method) await p.getByRole('combobox', { name: 'Payment method' }).selectOption(method)
  if (replace) p.once('dialog', (d) => d.accept())
  await click(p, replace ? 'Replace reply' : 'Confirm reply')
  await expect(p.locator('#reply')).toHaveValue('')
  await expect(p.locator('.reply .verbatim').last()).toContainText(text)
}
async function replacePayment(p: Page, previous: string, text: string, method: 'online' | 'pickup') {
  await p.locator('button.inspect').filter({ hasText: previous }).click()
  await click(p, 'Record or replace reply')
  await reply(p, text, method, true)
  await click(p, 'Analysis')
}
test('real payment replacements preserve unrelated approvals and retire earlier provider evidence', async ({
  page: p,
}) => {
  test.setTimeout(60000)
  const calls: string[] = []
  await p.route('**/api/review', (r) => {
    calls.push(r.request().url())
    return r.abort()
  })
  await start(p)
  await approve(p, /Approve .*website/i)
  await approve(p, /Approve .*ordering/i)
  await click(p, 'Review questions')
  await p.getByText('Compare checkout options').click()
  await click(p, 'Pay online')
  await click(p, 'Pay at pickup')
  await click(p, 'Analysis')
  await expect(p.locator('.choices')).not.toContainText('gateway')
  await expect(p.locator('.question').filter({ hasText: /provider/i })).toHaveCount(0)
  await click(p, 'Review questions')
  const card = 'Please integrate a gateway for online card payments.'
  const pickup = 'Pay at pickup only.'
  await reply(p, card, 'online')
  await click(p, 'Analysis')
  await approve(p, /Approve .*gateway/i)
  await click(p, 'Show all 4 questions')
  await p
    .locator('.question')
    .filter({ hasText: /provider/i })
    .click()
  await reply(p, 'Use Stripe.')
  await click(p, 'Project brief')
  await expect(output(p)).toContainText('Use Stripe. [R2]')
  await click(p, 'Checklist')
  await expect(output(p)).toContainText('gateway')
  await click(p, 'Edit')
  await replacePayment(p, card, pickup, 'pickup')
  await expect(p.getByRole('checkbox', { name: /gateway/i })).toHaveCount(0)
  await click(p, 'Project brief')
  await expect(output(p)).toContainText('Pay at pickup only. [R3]')
  await expect(output(p)).not.toContainText(/gateway|Stripe/i)
  await click(p, 'Questions')
  await expect(output(p)).not.toContainText(/provider/i)
  await click(p, 'Checklist')
  await expect(output(p)).toContainText('Build the website [S1]')
  await expect(output(p)).toContainText('Enable online ordering [S1]')
  await expect(output(p)).not.toContainText('gateway')
  await click(p, 'Edit')
  await replacePayment(p, pickup, card, 'online')
  await expect(p.getByRole('checkbox', { name: /Approve .*gateway/i })).not.toBeChecked()
  await click(p, 'Show all 4 questions')
  await p
    .locator('.question')
    .filter({ hasText: /provider/i })
    .click()
  await expect(p.locator('.reply .verbatim')).toContainText('Earlier reply · R2')
  await reply(p, 'Use Square.')
  await click(p, 'Project brief')
  await expect(output(p)).toContainText('Use Square. [R5]')
  await expect(output(p)).not.toContainText('Stripe')
  expect(calls).toEqual([])
})

test('editing, checking the source, re-approving and revoking updates the live outputs', async ({
  page: p,
}) => {
  await start(p)
  await approve(p, /Approve .*website/)
  await p.locator('button.inspect').filter({ hasText: 'Build the website' }).click()
  await click(p, 'Edit finding')
  await p.getByRole('textbox', { name: 'Label' }).fill('Build the bakery website')
  await click(p, 'Save wording for recheck')
  await expect(p.getByRole('checkbox', { name: /Approve .*bakery/ })).toBeDisabled()
  await click(p, 'Project brief')
  await expect(output(p)).not.toContainText('Build the bakery website')
  await click(p, 'Edit')
  await p.locator('button.inspect').filter({ hasText: 'Build the bakery website' }).click()
  await click(p, 'Edit finding')
  await expect(p.getByRole('dialog').getByRole('checkbox').first()).toBeChecked()
  await click(p, 'Verify finding')
  await approve(p, /Approve .*bakery/)
  await click(p, 'Project brief')
  await expect(output(p)).toContainText('Build the bakery website [S1]')
  await click(p, 'Edit')
  await approve(p, /Revoke .*bakery/)
  await click(p, 'Project brief')
  await click(p, 'Checklist')
  await expect(p.getByRole('button', { name: 'Copy checklist' })).toBeDisabled()
  await expect(output(p)).toHaveText('')
})

test('real question edits and order reach the copied list, then reset removes them', async ({
  page: p,
}) => {
  await p.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          Reflect.set(window, 'copied', text)
        },
      },
    }),
  )
  await start(p)
  await click(p, 'Review questions')
  await click(p, 'Edit question')
  await p.getByRole('dialog').getByRole('textbox').fill('How will guests pay?')
  await click(p, 'Save question')
  await click(p, 'Move down')
  await click(p, 'Copy questions (4)')
  const copy: string = await p.evaluate(() => Reflect.get(window, 'copied'))
  expect(copy.split('\n')[1]).toBe('How will guests pay?')
  await click(p, 'Project brief')
  await click(p, 'Questions')
  await click(p, 'Copy questions')
  expect(await p.evaluate(() => Reflect.get(window, 'copied'))).toBe(copy)
  await click(p, 'Settings')
  p.once('dialog', (d) => d.accept())
  await click(p, 'New review')
  await p.getByLabel('Client request').fill('Create a portfolio website. Include a gallery.')
  await click(p, 'Analyze request')
  await click(p, 'Project brief')
  await click(p, 'Questions')
  await expect(output(p)).not.toContainText(/guests pay|bakery|pickup/i)
})
