import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import revised from '../../../docs/plan/examples/revised-view.json' with { type: 'json' }

const fixture = '/tests/e2e/ui/fixture.html'
const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
async function sample(page: Page, path = '/') {
  await page.goto(path)
  await click(page, 'Use an example')
  await click(page, 'Analyze request')
  await expect(page.locator('.analysis')).toBeVisible()
}
async function fits(page: Page) {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        Array.from(document.querySelectorAll('main button:not([hidden])')).every(
          (b) => b.getBoundingClientRect().right <= innerWidth + 1,
        ),
    ),
  ).toBe(true)
}

test('validates input, preserves source, highlights evidence and starts again', async ({ page }) => {
  const calls: string[] = []
  await page.route('**/api/review', (r) => {
    calls.push(r.request().url())
    return r.abort()
  })
  await page.goto('/')
  const input = page.getByLabel('Client request')
  await input.fill('   ')
  await click(page, 'Analyze request')
  await expect(page.getByRole('status')).toContainText('Paste')
  const long = '🌐'.repeat(6001)
  await input.fill(long)
  await click(page, 'Analyze request')
  await expect(input).toHaveValue(long)
  await expect(page.getByRole('status')).toContainText('6,000')
  const text =
    'Build a clinic website.  Let patients request appointments.\nDo not add a chat widget. Can we launch soon?'
  await input.fill(text)
  await page.getByRole('button', { name: 'Analyze request' }).press('Enter')
  await expect(page.locator('.message .original')).toHaveText(text)
  await expect(page.locator('.scope')).toContainText('Enable booking requests')
  await expect(page.locator('.scope')).toContainText('Excluded')
  await expect(page.locator('main')).not.toContainText(/bakery|payment method/i)
  await fits(page)
  await page.getByRole('button', { name: /Enable booking requests/ }).click()
  await expect(page.locator('dialog mark')).toHaveText('Let patients request appointments.')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /Launch date/ }).click()
  await expect(page.locator('.reply mark')).toHaveText('Can we launch soon?')
  await fits(page)
  await click(page, 'Settings')
  page.once('dialog', (d) => d.accept())
  await click(page, 'New review')
  await expect(input).toHaveValue('')
  await input.fill('Create a portfolio website. Include a photo gallery.')
  await click(page, 'Analyze request')
  await expect(page.locator('.scope')).toContainText('gallery')
  await expect(page.locator('main')).not.toContainText('clinic')
  expect(calls).toEqual([])
})

test('local questions remain copyable without clipboard permission', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denied')) },
    }),
  )
  await sample(page)
  await click(page, 'Review questions')
  await click(page, 'Copy question')
  const fallback = page.getByLabel('Text to copy')
  await expect(fallback).toHaveValue(await page.locator('.reply>h2').innerText())
  await page.keyboard.press('Escape')
  await click(page, 'View original request')
  await expect(page.getByRole('dialog')).toContainText('bakery website')
})

test('contract harness records human approval, preview, move and answer events', async ({ page }) => {
  await sample(page, fixture)
  await page.getByRole('checkbox', { name: 'Approve Build the bakery website.' }).click()
  await click(page, 'Review questions')
  await page.getByText('Compare checkout options').click()
  await click(page, 'Pay online')
  await expect(page.locator('.mock')).toContainText('Sample total')
  await click(page, 'Pay at pickup')
  await click(page, 'Move down')
  await page.getByLabel('Client reply').fill('Please integrate a gateway for online card payments.')
  await page.getByRole('combobox', { name: 'Payment method', exact: true }).selectOption('online')
  await click(page, 'Confirm reply')
  expect(await page.evaluate(() => Reflect.get(window, 'events'))).toEqual([
    { type: 'APPROVE', key: 'website' },
    { type: 'MOVE', key: 'payment', direction: 'down' },
    {
      type: 'ANSWER',
      key: 'payment',
      text: 'Please integrate a gateway for online card payments.',
      choice: 'online',
      role: 'constraint',
      replaces: null,
    },
  ])
  await fits(page)
})

test('revised view copies all three exact outputs and addresses the current reply', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (s: string) => {
          Reflect.set(window, 'copied', s)
          return Promise.resolve()
        },
      },
    }),
  )
  await sample(page, fixture + '?revised')
  await click(page, 'Project brief')
  for (const part of ['brief', 'checklist', 'questions'] as const) {
    if (part !== 'brief') await click(page, part === 'checklist' ? 'Checklist' : 'Questions')
    await click(page, 'Copy ' + part)
    expect(await page.evaluate(() => Reflect.get(window, 'copied'))).toBe(revised.copy[part])
    await fits(page)
  }
  await click(page, 'Project navigation')
  await page.locator('.drawer').getByText('Analysis').click()
  await page.getByRole('button', { name: /Customers pay at pickup/ }).click()
  await click(page, 'Record or replace reply')
  await expect(page.locator('.reply')).toContainText('R2 replaces R1')
  await page.locator('#reply').fill('Pay online instead.')
  await page.getByRole('combobox', { name: 'Payment method', exact: true }).selectOption('online')
  page.once('dialog', (d) => d.accept())
  await click(page, 'Replace reply')
  expect(await page.evaluate(() => Reflect.get(window, 'events').at(-1))).toMatchObject({
    type: 'ANSWER',
    replaces: 'R2',
  })
})

test('only the approved redacted preview reaches the adapter, once', async ({ page }) => {
  const requests: unknown[] = []
  await page.route('**/api/review', (route) => {
    requests.push(route.request().postDataJSON())
    return route.fulfill({ status: 429, json: { version: 1, code: 'RATE_LIMIT' } })
  })
  await page.goto('/')
  await page.getByLabel('Client request').fill('Build a website. Contact demo@example.org')
  await click(page, 'Analyze request')
  await page.getByRole('checkbox', { name: /Approve .*website/i }).click()
  await click(page, 'Try AI assistance')
  await click(page, 'Stay local')
  expect(requests).toEqual([])
  await click(page, 'Try AI assistance')
  const dialog = page.getByRole('dialog')
  const approve = dialog.getByRole('checkbox')
  const send = dialog.getByRole('button', { name: 'Send preview' })
  await expect(send).toBeDisabled()
  await approve.check()
  await dialog.getByRole('textbox').last().fill('Contact [REDACTED]')
  await expect(approve).not.toBeChecked()
  expect(requests).toEqual([])
  await approve.check()
  const payload = JSON.parse((await dialog.locator('pre').textContent()) ?? '')
  await send.click()
  await expect(page.getByRole('status')).toContainText('limit reached')
  expect(requests).toEqual([payload])
  expect(JSON.stringify(requests)).not.toContain('demo@example.org')
  await expect(page.getByRole('button', { name: 'Try AI assistance' })).toHaveCount(0)
  await click(page, 'Project brief')
  await click(page, 'Checklist')
  await expect(page.locator('.output')).toContainText('Build the website [S1]')
  await expect(page.getByRole('button', { name: 'Copy checklist' })).toBeEnabled()
})

test('manual correction and question edits dispatch to the review boundary', async ({ page }) => {
  await sample(page, fixture)
  await click(page, '+ Add finding')
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox', { name: 'Label' }).fill('Accept bakery orders')
  await click(page, 'Verify finding')
  await expect(dialog.getByRole('alert')).toContainText('evidence')
  await dialog.getByRole('checkbox').first().check()
  await click(page, 'Verify finding')
  await click(page, 'Review questions')
  await click(page, 'Edit question')
  await dialog.getByRole('textbox').fill('How should customers pay for orders?')
  await click(page, 'Save question')
  expect(await page.evaluate(() => Reflect.get(window, 'events'))).toMatchObject([
    { type: 'REVIEW', item: { label: 'Accept bakery orders', sourceIds: ['S1'], role: 'task' } },
    { type: 'QUESTION_EDIT', key: 'payment', question: 'How should customers pay for orders?' },
  ])
})
