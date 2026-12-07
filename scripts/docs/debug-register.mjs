import { chromium } from '@playwright/test'

const BASE = 'http://localhost:5173'
const API = 'http://localhost:8000'

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1280, height: 820 }, baseURL: BASE })
await context.addInitScript(() => {
  window.localStorage.setItem('hackathon-manager-language', 'pl')
})
const page = await context.newPage()
await page.goto('/login')
await page.getByLabel('E-mail').fill('marek@local.dev')
await page.getByLabel('Hasło').fill('Participant123!')
await page.getByRole('button', { name: 'Zaloguj się' }).click()
await page.waitForURL(/hackathons/)
const login = await context.request.post(`${API}/api/auth/login`, {
  form: { username: 'marek@local.dev', password: 'Participant123!' },
})
const token = (await login.json()).access_token
await context.request.fetch(`${API}/api/auth/me`, {
  method: 'PATCH',
  headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  data: JSON.stringify({ language: 'pl' }),
})
const list = await context.request.fetch(`${API}/api/hackathons?limit=50`, {
  headers: { Authorization: `Bearer ${token}` },
})
const data = await list.json()
const demo = data.items.find((i) => i.name === 'Hackathon Demo').public_id
await page.goto(`/hackathons/${demo}/register`)
await page.waitForTimeout(5000)
const text = await page.evaluate(() => document.body.innerText.slice(0, 1200))
console.log('--- PAGE ---')
console.log(text)
await browser.close()
