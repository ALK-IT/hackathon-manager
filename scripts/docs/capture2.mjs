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

async function listHackathons(request, token) {
  const response = await request.fetch(`${API}/api/hackathons?limit=50`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const data = await response.json()
  return {
    demo: data.items.find((item) => item.name === 'Hackathon Demo').public_id,
    ended: data.items.find((item) => item.name === 'Zakończony Hackathon Demo')
      .public_id,
  }
}

async function openTab(page, name) {
  await page.getByRole('tab', { name }).click()
}

async function run() {
  const browser = await chromium.launch()
  const apiContext = await browser.newContext()
  const adminToken = await login(apiContext.request, 'admin@local.dev', 'Admin123!')
  const { demo: hackathonId, ended: endedId } = await listHackathons(
    apiContext.request,
    adminToken,
  )

  // ---------- anna: d09 (details), d14 (resources), d16 (surveys) ----------
  const anna = await openSession(browser, 'anna@local.dev', 'Participant123!')
  const annaPage = anna.page

  await annaPage.goto(`/hackathons/${hackathonId}`)
  await annaPage.getByText('Organizator').first().waitFor({ timeout: 20000 })
  await annaPage.getByText('Rejestracja').first().waitFor({ timeout: 20000 })
  await annaPage.waitForTimeout(500)
  await shot(annaPage, 'd09-participant-details')

  await annaPage.goto(`/hackathons/${hackathonId}/participant-area`)
  await openTab(annaPage, 'Moje zasoby')
  await annaPage.getByText('Demo API keys').waitFor({ timeout: 20000 })
  await shot(annaPage, 'd14-participant-resources')

  await openTab(annaPage, 'Ankiety')
  await annaPage
    .getByText('Jak oceniasz wydarzenie?')
    .first()
    .waitFor({ timeout: 20000 })
  await annaPage.waitForTimeout(500)
  await shot(annaPage, 'd16-surveys')
  await anna.context.close()

  // ---------- ola: d38 (waitlist), d39 (apply dialog) ----------
  const ola = await openSession(browser, 'ola@local.dev', 'Participant123!')
  const olaPage = ola.page

  await olaPage.goto(`/hackathons/${hackathonId}/participant-area`)
  await openTab(olaPage, 'Harmonogram')
  await olaPage.getByText('Warsztaty: AI w praktyce').waitFor({ timeout: 20000 })
  const workshopCard = olaPage
    .getByText('Warsztaty: AI w praktyce')
    .first()
    .locator('xpath=ancestor::li')
  await workshopCard
    .getByRole('button', { name: 'ZAPISZ SIĘ' })
    .nth(1)
    .click()
  await olaPage.getByText(/W kolejce/).first().waitFor({ timeout: 20000 })
  await shot(olaPage, 'd38-waitlist')

  await openTab(olaPage, 'Tablica drużyn')
  await olaPage.getByText('Seed Squad').waitFor({ timeout: 20000 })
  await olaPage.getByRole('button', { name: 'APLIKUJ' }).first().click()
  await olaPage.getByRole('dialog').waitFor({ timeout: 20000 })
  await olaPage.waitForTimeout(400)
  await shot(olaPage, 'd39-teams-board-apply')
  await olaPage
    .getByRole('dialog')
    .getByRole('button', { name: /Wyślij|Zgłoś/ })
    .first()
    .click()
    .catch(() => {})
  await olaPage.waitForTimeout(800)
  await ola.context.close()

  // ---------- jan: d34 (categories + voting loaded) ----------
  const jan = await openSession(browser, 'jan@local.dev', 'Participant123!')
  const janPage = jan.page
  await janPage.goto(`/hackathons/${endedId}/participant-area`)
  await openTab(janPage, 'Konkursy')
  await janPage.getByText('Best Use of AI').first().waitFor({ timeout: 20000 })
  await janPage
    .getByText('Głosowanie')
    .first()
    .waitFor({ timeout: 20000 })
    .catch(() => {})
  await janPage.waitForFunction(
    () => !document.body.innerText.includes('Ładowanie'),
    { timeout: 20000 },
  ).catch(() => {})
  await janPage.waitForTimeout(500)
  await shot(janPage, 'd34-participant-categories-entries')
  await jan.context.close()

  // ---------- admin: d23, d28, d29, d42, d43, d44, d45 ----------
  const admin = await openSession(browser, 'admin@local.dev', 'Admin123!')
  const adminPage = admin.page

  // d23: manager teams (with retry on transient fetch error)
  await adminPage.goto(`/hackathons/${hackathonId}`)
  await openTab(adminPage, 'Drużyny')
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const ok = await adminPage
      .getByText('Seed Squad')
      .first()
      .waitFor({ timeout: 15000 })
      .then(() => true)
      .catch(() => false)
    if (ok) break
    await adminPage.reload()
    await openTab(adminPage, 'Drużyny')
  }
  await adminPage.getByText('Seed Squad').first().waitFor({ timeout: 15000 })
  await shot(adminPage, 'd23-manager-teams')

  // d28: jury
  await openTab(adminPage, 'Jury')
  await adminPage.getByText('juror@local.dev').waitFor({ timeout: 20000 })
  await shot(adminPage, 'd28-manager-jury')

  // d45: certificates on ended hackathon
  await adminPage.goto(`/hackathons/${endedId}`)
  await openTab(adminPage, 'Certyfikaty')
  await adminPage
    .getByText(/Wystaw|certyfikat|Anna|Jan|Ola/i)
    .first()
    .waitFor({ timeout: 20000 })
    .catch(() => {})
  await adminPage.waitForTimeout(800)
  await shot(adminPage, 'd45-manager-certificates-list')

  // d29: tasks on ended hackathon (has seeded tasks)
  await openTab(adminPage, 'Zadania')
  await adminPage
    .getByText('Indywidualny prototyp UX')
    .first()
    .waitFor({ timeout: 20000 })
  await shot(adminPage, 'd29-manager-tasks')

  // d42: team applications dialog (ola's pending application)
  await adminPage.goto(`/hackathons/${hackathonId}`)
  await openTab(adminPage, 'Drużyny')
  await adminPage.getByText('Seed Squad').first().waitFor({ timeout: 20000 })
  await adminPage
    .getByRole('button', { name: /Podania/ })
    .first()
    .click()
  await adminPage.getByRole('dialog').waitFor({ timeout: 20000 })
  await adminPage.getByText('ola@local.dev').waitFor({ timeout: 20000 })
  await shot(adminPage, 'd42-team-applications')
  await adminPage
    .getByRole('dialog')
    .getByRole('button', { name: /Zamknij|Anuluj/ })
    .first()
    .click()
    .catch(() => {})

  // d43: signups dialog on the workshop item
  await openTab(adminPage, 'Harmonogram')
  await adminPage
    .getByText('Warsztaty: AI w praktyce')
    .first()
    .waitFor({ timeout: 20000 })
  const signupsButtons = adminPage.getByRole('button', { name: 'Zapisani' })
  const signupsCount = await signupsButtons.count()
  let dialogOpened = false
  for (let i = 0; i < signupsCount; i += 1) {
    await signupsButtons.nth(i).click()
    const found = await adminPage
      .getByRole('dialog')
      .getByText('anna@local.dev')
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false)
    if (found) {
      dialogOpened = true
      break
    }
    await adminPage
      .getByRole('dialog')
      .getByRole('button', { name: 'Anuluj' })
      .first()
      .click()
      .catch(() => {})
  }
  if (!dialogOpened) throw new Error('workshop signups dialog not found')
  await adminPage.waitForTimeout(400)
  await shot(adminPage, 'd43-signups-dialog')
  await adminPage
    .getByRole('dialog')
    .getByRole('button', { name: 'Anuluj' })
    .first()
    .click()
    .catch(() => {})

  // d44: survey results (1 response)
  await openTab(adminPage, 'Ankiety')
  await adminPage
    .getByText('Jak oceniasz wydarzenie?')
    .first()
    .waitFor({ timeout: 20000 })
  await adminPage.getByRole('button', { name: 'Wyniki' }).first().click()
  await adminPage.getByRole('dialog').waitFor({ timeout: 20000 })
  await adminPage.waitForTimeout(800)
  await shot(adminPage, 'd44-survey-results')

  await admin.context.close()
  await browser.close()
  console.log('ALL DONE')
}

run().catch((error) => {
  console.error(error)
  process.exit(1)
})
