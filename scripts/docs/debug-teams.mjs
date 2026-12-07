import { chromium } from '@playwright/test'

const BASE = 'http://localhost:5173'

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1280, height: 820 }, baseURL: BASE })
await context.addInitScript(() => {
  window.localStorage.setItem('hackathon-manager-language', 'pl')
})
const page = await context.newPage()
page.on('console', (msg) => {
  if (msg.type() === 'error') console.log('CONSOLE:', msg.text().slice(0, 300))
})
page.on('response', (res) => {
  if (res.status() >= 400) {
    console.log('HTTP', res.status(), res.request().method(), res.url().slice(0, 140))
  }
})
page.on('requestfailed', (req) => {
  console.log('REQFAIL', req.method(), req.url().slice(0, 140), req.failure()?.errorText)
})
await page.goto('/login')
await page.getByLabel('E-mail').fill('admin@local.dev')
await page.getByLabel('Hasło').fill('Admin123!')
await page.getByRole('button', { name: 'Zaloguj się' }).click()
await page.waitForURL(/hackathons/)
const list = await context.request.fetch('http://localhost:8000/api/hackathons?limit=50')
const data = await list.json()
const demo = data.items.find((i) => i.name === 'Hackathon Demo')
await page.goto(`/hackathons/${demo.public_id}`)
await page.getByRole('tab', { name: 'Drużyny' }).click()
await page.waitForTimeout(6000)
const body = await page.evaluate(() => document.body.innerText.slice(0, 1500))
console.log('--- PAGE TEXT ---')
console.log(body)
await browser.close()
