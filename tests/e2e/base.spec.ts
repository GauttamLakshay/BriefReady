import { test, expect } from '@playwright/test'

test('sample stays local and a refresh clears the review', async ({page}) => {
  let calls = 0
  await page.route('**/api/review', route => { calls++; return route.abort() })
  await page.goto('/')
  const input = page.getByLabel('Client request')
  await expect(input).toHaveValue('')
  await page.getByRole('button', { name: 'Use an example' }).click()
  await expect(input).toHaveValue(/bakery website/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.reload()
  await expect(input).toHaveValue('')
  expect(calls).toBe(0)
})
