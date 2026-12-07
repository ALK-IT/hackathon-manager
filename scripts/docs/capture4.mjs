import { chromium } from '@playwright/test'

const BASE = 'http://localhost:5173'
const API = 'http://localhost:8000'
const OUT = '/out'

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true })
  console.log('shot', name)
}

async function openSession(browser, email, password) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 820 },
    baseURL: BASE,
  })
  await context.addInitScript(() => {
    window.localStorage.setItem('hackathon-manager-language', 'pl')
  })
  const page = await context.newPage()
  await page.goto('/login')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Hasło').fill(password)
  await page.getByRole('button', { name: 'Zaloguj się' }).click()
  await page.waitForURL(/hackathons|profile/)
  return { context, page }
}

const browser = await chromium.launch()
const apiContext = await browser.newContext()
const adminToken = await (
  await apiContext.request.post(`${API}/api/auth/login`, {
    form: { username: 'admin@local.dev', password: 'Admin123!' },
  })
).json()
const token = adminToken.access_token
const list = await (
  await apiContext.request.fetch(`${API}/api/hackathons?limit=50`, {
    headers: { Authorization: `Bearer ${token}` },
  })
).json()
const demo = list.items.find((i) => i.name === 'Hackathon Demo').public_id
const ended = list.items.find((i) => i.name === 'Zakończony Hackathon Demo').public_id
const live = list.items.find((i) => i.name === 'Hackathon w trakcie').public_id

// ---------- d48: participant registration form (marek, fresh user) ----------
const marek = await openSession(browser, 'marek@local.dev', 'Participant123!')
const marekLogin = await apiContext.request.post(`${API}/api/auth/login`, {
  form: { username: 'marek@local.dev', password: 'Participant123!' },
})
const marekToken = (await marekLogin.json()).access_token
await apiContext.request.fetch(`${API}/api/auth/me`, {
  method: 'PATCH',
  headers: {
    Authorization: `Bearer ${marekToken}`,
    'content-type': 'application/json',
  },
  data: JSON.stringify({ name: 'Marek Kandydat', language: 'pl' }),
})
await marek.page.goto(`/hackathons/${demo}/register`)
await marek.page
  .getByLabel(/Opisz/)
  .first()
  .waitFor({ timeout: 20000 })
  .catch(() => marek.page.waitForTimeout(3000))
await marek.page.getByText('Dołącz do drużyny').click()
await marek.page.getByLabel('Kod drużyny').fill('LIVESQ42')
await marek.page.waitForTimeout(500)
await shot(marek.page, 'd48-participant-register-form')
await marek.context.close()

// ---------- d49 + d50: anna on the in-progress hackathon ----------
const anna = await openSession(browser, 'anna@local.dev', 'Participant123!')
await anna.page.goto(`/hackathons/${live}/participant-area`)
await anna.page.getByText('Live Squad').first().waitFor({ timeout: 20000 })
await anna.page.waitForTimeout(1200)
await shot(anna.page, 'd50-qr-scanner')
await anna.page
  .getByText('Aplikacja wspomagająca organizację wydarzeń')
  .first()
  .waitFor({ timeout: 20000 })
await anna.page.waitForTimeout(500)
await shot(anna.page, 'd49-participant-task-submission')
await anna.context.close()

// ---------- d51: manager QR generator (Obecność tab) ----------
const admin = await openSession(browser, 'admin@local.dev', 'Admin123!')
await admin.page.goto(`/hackathons/${live}`)
await admin.page.getByRole('tab', { name: 'Kod QR' }).click()
await admin.page.getByText('Potwierdzanie obecności').waitFor({ timeout: 20000 })
await admin.page.getByRole('button', { name: 'Wygeneruj kod QR' }).click()
await admin.page.waitForTimeout(1500)
await admin.page.getByRole('img').first().waitFor({ timeout: 20000 })
await shot(admin.page, 'd51-qr-generator')

// ---------- d52: attendance hub — Zasoby view (Hackathon Demo) ----------
await admin.page.goto(`/hackathons/${demo}/attendance`)
await admin.page.getByRole('tab', { name: 'Zasoby' }).click()
await admin.page.getByText('Demo API keys').waitFor({ timeout: 20000 })
await shot(admin.page, 'd52-manager-resources')

// ---------- d53: attendance hub — Rozwiązania view (ended hackathon) ----------
await admin.page.goto(`/hackathons/${ended}/attendance`)
await admin.page.getByRole('tab', { name: 'Rozwiązania' }).click()
await admin.page.waitForTimeout(1500)
await shot(admin.page, 'd53-solutions-review')

// ---------- d54: hackathon settings page ----------
await admin.page.goto(`/hackathons/${demo}/settings`)
await admin.page.waitForTimeout(1500)
await shot(admin.page, 'd54-hackathon-settings')

await admin.context.close()
await browser.close()
console.log('ALL DONE')
