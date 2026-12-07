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
await page.getByLabel('E-mail').fill('admin@local.dev')
await page.getByLabel('Hasło').fill('Admin123!')
await page.getByRole('button', { name: 'Zaloguj się' }).click()
await page.waitForURL(/hackathons/)
const login = await context.request.post(`${API}/api/auth/login`, {
  form: { username: 'admin@local.dev', password: 'Admin123!' },
})
const token = (await login.json()).access_token
const list = await context.request.fetch(`${API}/api/hackathons?limit=50`, {
  headers: { Authorization: `Bearer ${token}` },
})
const data = await list.json()
const demo = data.items.find((i) => i.name === 'Hackathon Demo').public_id
await page.goto(`/hackathons/${demo}/attendance`)
await page.waitForTimeout(5000)
const buttons = await page.getByRole('button').allTextContents()
console.log('BUTTONS:', JSON.stringify(buttons))
const text = await page.evaluate(() => document.body.innerText.slice(0, 800))
console.log('--- PAGE ---')
console.log(text)
await browser.close()
