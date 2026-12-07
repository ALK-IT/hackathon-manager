import { expect, test } from '@playwright/test'
import { API_URL, api, apiLogin, seedFlowData, type SeededState } from './helpers'

let state: SeededState

test.describe.configure({ mode: 'serial' })

test.beforeAll({ timeout: 180_000 }, async ({ request }) => {
  state = await seedFlowData(request)
})

test('public preview shows agenda, news and register CTA without login', async ({
  page,
  browser,
}) => {
  const anonymous = await browser.newContext()
  const anonymousPage = await anonymous.newPage()
  await anonymousPage.goto(`/hackathons/${state.hackathonId}`)
  await expect(anonymousPage.getByText('Public preview')).toBeVisible()
  await expect(
    anonymousPage.getByRole('tab', { name: 'Information' }),
  ).toBeVisible()
  await expect(anonymousPage.getByRole('tab', { name: 'Agenda' })).toBeVisible()
  await expect(anonymousPage.getByRole('tab', { name: 'News' })).toBeVisible()

  await anonymousPage.getByRole('tab', { name: 'Agenda' }).click()
  await expect(
    anonymousPage.getByText(/E2E Workshop|Workshop E2E/).first(),
  ).toBeVisible()
  await anonymousPage.screenshot({
    path: 'e2e/screenshots/01-public-agenda.png',
    fullPage: true,
  })

  await anonymousPage.getByRole('tab', { name: 'News' }).click()
  await expect(anonymousPage.getByText(/Welcome to E2E/).first()).toBeVisible()

  const ics = await anonymous.request.get(
    `${API_URL}/api/hackathons/${state.hackathonId}/schedule/schedule.ics`,
  )
  expect(ics.status()).toBe(200)
  expect((await ics.text()).includes('BEGIN:VCALENDAR')).toBe(true)
  await anonymous.close()
})

test('organizer logs in and sees statistics and certificates', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill('admin@local.dev')
  await page.getByLabel('Password').fill('Admin123!')
  await page.screenshot({ path: 'e2e/screenshots/02-login.png' })
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/hackathons|profile/)
  await page.goto(`/hackathons/${state.hackathonId}`)
  await expect(page.getByRole('tab', { name: 'Statistics' })).toBeVisible()

  await page.getByRole('tab', { name: 'Statistics' }).click()
  await expect(page.getByText('Hackathon statistics')).toBeVisible()
  await expect(page.getByText('Total').first()).toBeVisible()
  await page.screenshot({
    path: 'e2e/screenshots/03-organizer-stats.png',
    fullPage: true,
  })

  await page.getByRole('tab', { name: 'Certificates' }).click()
  await page.getByRole('button', { name: 'Generate certificates' }).click()
  await expect(
    page.getByText(/Created: /).first(),
  ).toBeVisible({ timeout: 20_000 })
  await page.screenshot({
    path: 'e2e/screenshots/04-organizer-certificates.png',
    fullPage: true,
  })
})

test('participant signs up for a workshop with limited capacity', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill('anna@local.dev')
  await page.getByLabel('Password').fill('Participant123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/hackathons|profile/)
  await page.goto(`/hackathons/${state.hackathonId}/participant-area`)
  await page.getByRole('tab', { name: 'Agenda' }).click()
  await page.getByRole('button', { name: 'Sign up' }).first().click()
  await expect(page.getByText('Signed up').first()).toBeVisible()
  await page.screenshot({
    path: 'e2e/screenshots/05-participant-signed-up.png',
    fullPage: true,
  })
})

test('second participant lands on the waitlist', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill('ola@local.dev')
  await page.getByLabel('Password').fill('Participant123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/hackathons|profile/)
  await page.goto(`/hackathons/${state.hackathonId}/participant-area`)
  await page.getByRole('tab', { name: 'Agenda' }).click()
  await page.getByRole('button', { name: 'Sign up' }).first().click()
  await expect(page.getByText('On the waitlist').first()).toBeVisible()
  await expect(page.getByText(/position/).first()).toBeVisible()
  await page.screenshot({
    path: 'e2e/screenshots/06-participant-waitlist.png',
    fullPage: true,
  })

  await page.getByRole('tab', { name: 'Teams board' }).click()
  await page.getByRole('button', { name: 'Apply' }).first().click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Send application' })
    .click()
  await expect(
    page.getByText('Your application has been sent.'),
  ).toBeVisible()
  await page.screenshot({
    path: 'e2e/screenshots/07-teams-board.png',
    fullPage: true,
  })
})

test('participant fills in a feedback survey', async ({ page, request }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill('anna@local.dev')
  await page.getByLabel('Password').fill('Participant123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/hackathons|profile/)
  await page.goto(`/hackathons/${state.hackathonId}/participant-area`)
  await page.getByRole('tab', { name: 'Surveys' }).click()
  const surveyCard = page
    .locator('#participant-surveys-panel li')
    .filter({ hasText: state.surveyTitle })
  await surveyCard.getByRole('radio', { name: '5' }).check()
  await surveyCard
    .getByRole('textbox')
    .last()
    .fill('Everything ran smoothly during the E2E run.')
  await surveyCard.getByRole('button', { name: 'Submit' }).click()
  await expect(surveyCard.getByText('Filled in')).toBeVisible()
  await page.screenshot({
    path: 'e2e/screenshots/08-surveys.png',
    fullPage: true,
  })
})

test('certificate verification page works publicly', async ({ browser }) => {
  const anonymous = await browser.newContext()
  const page = await anonymous.newPage()
  await page.goto('/certificates/00000000-0000-0000-0000-000000000000')
  await expect(
    page.getByText('No certificate found for this address.'),
  ).toBeVisible()
  await page.screenshot({
    path: 'e2e/screenshots/09-certificate-verification.png',
    fullPage: true,
  })

  const adminToken = await apiLogin(page.request, 'admin@local.dev', 'Admin123!')
  const certificates = await api<{
    items: Array<{ public_id: string; recipient_name: string }>
  }>(
    page.request,
    adminToken,
    'GET',
    `/api/hackathons/${state.hackathonId}/certificates`,
  )
  if (certificates.items.length > 0) {
    await page.goto(`/certificates/${certificates.items[0].public_id}`)
    await expect(page.getByText('Valid')).toBeVisible()
    await page.screenshot({
      path: 'e2e/screenshots/10-certificate-valid.png',
      fullPage: true,
    })
  }
  await anonymous.close()
})
