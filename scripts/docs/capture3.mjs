import { chromium } from '@playwright/test'

const BASE = 'http://localhost:5173'
const API = 'http://localhost:8000'
const OUT = '/out'

async function login(request, email, password) {
  const response = await request.post(`${API}/api/auth/login`, {
    form: { username: email, password },
  })
  return (await response.json()).access_token
}

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true })
  console.log('shot', name)
}

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1280, height: 820 },
  baseURL: BASE,
})
await context.addInitScript(() => {
  window.localStorage.setItem('hackathon-manager-language', 'pl')
})
const page = await context.newPage()
await page.goto('/login')
await page.getByLabel('E-mail').fill('admin@local.dev')
await page.getByLabel('Hasło').fill('Admin123!')
await page.getByRole('button', { name: 'Zaloguj się' }).click()
await page.waitForURL(/hackathons/)

const token = await login(context.request, 'admin@local.dev', 'Admin123!')
const list = await context.request.fetch(`${API}/api/hackathons?limit=50`, {
  headers: { Authorization: `Bearer ${token}` },
})
const data = await list.json()
const hackathonId = data.items.find((i) => i.name === 'Hackathon Demo').public_id

// d43: signups dialog on the workshop item
await page.goto(`/hackathons/${hackathonId}`)
await page.getByRole('tab', { name: 'Harmonogram' }).click()
await page
  .getByText('Warsztaty: AI w praktyce')
  .first()
  .waitFor({ timeout: 20000 })
const signupsButtons = page.getByRole('button', { name: 'Zapisani' })
const signupsCount = await signupsButtons.count()
let dialogOpened = false
for (let i = 0; i < signupsCount; i += 1) {
  await signupsButtons.nth(i).click()
  const found = await page
    .getByRole('dialog')
    .getByText('anna@local.dev')
    .waitFor({ timeout: 5000 })
    .then(() => true)
    .catch(() => false)
  if (found) {
    dialogOpened = true
    break
  }
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Anuluj' })
    .first()
    .click()
    .catch(() => {})
}
if (!dialogOpened) throw new Error('workshop signups dialog not found')
await page.waitForTimeout(400)
await shot(page, 'd43-signups-dialog')
await page
  .getByRole('dialog')
  .getByRole('button', { name: 'Anuluj' })
  .first()
  .click()
  .catch(() => {})

// d44: survey results
await page.getByRole('tab', { name: 'Ankiety' }).click()
await page
  .getByText('Jak oceniasz wydarzenie?')
  .first()
  .waitFor({ timeout: 20000 })
await page.getByRole('button', { name: 'Wyniki' }).first().click()
await page
  .getByText(/Odpowiedzi: 1/)
  .first()
  .waitFor({ timeout: 20000 })
  .catch(() => page.waitForTimeout(3000))
await page.waitForTimeout(800)
await shot(page, 'd44-survey-results')

await context.close()
await browser.close()
console.log('ALL DONE')
