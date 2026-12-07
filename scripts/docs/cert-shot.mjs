import { chromium } from '@playwright/test'
const API = 'http://localhost:8000'
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 }, baseURL: 'http://localhost:5173' })
await ctx.addInitScript(() => window.localStorage.setItem('hackathon-manager-language', 'pl'))
const page = await ctx.newPage()
const login = await ctx.request.post(`${API}/api/auth/login`, { form: { username: 'admin@local.dev', password: 'Admin123!' } })
const token = (await login.json()).access_token
const list = await ctx.request.fetch(`${API}/api/hackathons?limit=50`, { headers: { Authorization: `Bearer ${token}` } })
const items = (await list.json()).items.filter((h) => h.name === 'Zakończony Hackathon Demo')
const endedId = items[0].public_id
const certs = await ctx.request.fetch(`${API}/api/hackathons/${endedId}/certificates`, { headers: { Authorization: `Bearer ${token}` } })
const certItems = (await certs.json()).items
if (certItems.length === 0) {
  await ctx.request.fetch(`${API}/api/hackathons/${endedId}/certificates/generate`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
}
const certs2 = await ctx.request.fetch(`${API}/api/hackathons/${endedId}/certificates`, { headers: { Authorization: `Bearer ${token}` } })
const cert = (await certs2.json()).items[0]
await page.goto(`/hackathons/${endedId}`)
await page.waitForTimeout(1500)
await page.screenshot({ path: '/out/d45-manager-certificates-list.png', fullPage: true })
await page.goto(`/certificates/${cert.public_id}`)
await page.getByText('Ważny').first().waitFor({ timeout: 15000 })
await page.screenshot({ path: '/out/d46-certificate-valid.png', fullPage: true })
await page.goto(`/certificates/00000000-0000-0000-0000-000000000000`)
await page.waitForTimeout(1000)
await page.screenshot({ path: '/out/d47-certificate-not-found.png', fullPage: true })
await browser.close()
console.log('done', cert.public_id)
