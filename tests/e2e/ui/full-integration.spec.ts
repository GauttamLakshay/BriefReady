import { test, expect } from '@playwright/test'
import type { Suggestion } from '../../../src/contracts'
import { handle } from '../../../worker/index'
import { MODEL } from '../../../worker/provider'

test('real UI enables consented assistance and displays a verified additional question', async ({ page }) => {
  const calls: string[] = []
  const received: unknown[] = []
  const finding: Suggestion = {
    key: 'records.reporting',
    label: 'Student reports',
    status: 'Unclear',
    role: 'open',
    sourceIds: ['S2'],
    flags: [],
    question: 'Which reports should the school generate from student records?',
  }
  await page.route('**/api/review', async route => {
    const req = route.request()
    received.push(req.postDataJSON())
    const response = await handle(new Request(req.url(), {
      method: req.method(),
      headers: req.headers(),
      body: req.postData(),
    }), {
      AI: { run: async (model, input) => {
        calls.push(model)
        expect(JSON.stringify(input)).not.toContain('demo@example.org')
        return { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ suggestions: [finding] }) } }] }
      } },
      REVIEW_LIMITER: { limit: async () => ({ success: true }) },
      ROUTE_LIMITER: { limit: async () => ({ success: true }) },
    })
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() })
  })
  await page.goto('/')
  await page.getByLabel('Client request').fill('Create a school website. Store student records. Contact demo@example.org.')
  await page.getByRole('button', { name: 'Analyze request', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: /Approve Build the website/ })).toBeEnabled()
  await expect(page.locator('.analysis')).not.toContainText('Local findings only')
  expect(received).toEqual([])
  await page.getByRole('button', { name: 'Try AI assistance' }).click()
  const preview = page.getByRole('dialog', { name: 'Review masked text' })
  const send = preview.getByRole('button', { name: 'Send preview' })
  await expect(send).toBeDisabled()
  await preview.getByRole('checkbox').check()
  await send.click()
  await expect(page.getByRole('status')).toContainText('Assisted review')
  await page.getByRole('button', { name: /Show all .* questions/ }).click()
  await expect(page.locator('.questions')).toContainText(finding.question!)
  expect(received).toHaveLength(1)
  expect(JSON.stringify(received)).not.toContain('demo@example.org')
  expect(calls).toEqual([MODEL])
  await expect(page.getByRole('button', { name: 'Try AI assistance' })).toHaveCount(0)
  await page.getByRole('checkbox', { name: /Approve Build the website/ }).click()
  await page.getByRole('button', { name: 'Project brief', exact: true }).click()
  await page.getByRole('button', { name: 'Checklist', exact: true }).click()
  await expect(page.getByRole('main')).toContainText('Build the website')
})
