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

async function api(request, token, method, path, data) {
  const response = await request.fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    data: data === undefined ? undefined : JSON.stringify(data),
  })
  if (!response.ok()) {
    throw new Error(`${method} ${path}: ${response.status()} ${await response.text()}`)
  }
  return response.status() === 204 ? null : response.json()
}

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true })
  console.log('shot', name)
}

async function openSession(browser, request, email, password) {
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
  return { context, page, token: await login(request, email, password) }
}

async function main() {
  const browser = await chromium.launch()
  const request = browser.newBrowserCDPSession ? null : null
  const apiContext = await browser.newContext()
  const apiRequest = apiContext.request

  const adminToken = await login(apiRequest, 'admin@local.dev', 'Admin123!')
  const annaToken = await login(apiRequest, 'anna@local.dev', 'Participant123!')
  await api(apiRequest, adminToken, 'PATCH', '/api/auth/me', {
    name: 'Local Admin',
    language: 'pl',
  })
  await api(apiRequest, annaToken, 'PATCH', '/api/auth/me', {
    name: 'Anna Participant',
    language: 'pl',
  })

  const list = await api(
    apiRequest,
    adminToken,
    'GET',
    '/api/hackathons?limit=50',
  )
  const demo = list.items.find((item) => item.name === 'Hackathon Demo')
  const hackathonId = demo.public_id

  const now = Date.now()
  const iso = (ms) => new Date(now + ms).toISOString()

  const asItems = (response) =>
    Array.isArray(response) ? response : (response.items ?? [])
  let categories = await api(
    apiRequest,
    adminToken,
    'GET',
    `/api/hackathons/${hackathonId}/competition-categories`,
  )
  if (asItems(categories).length === 0) {
    await api(
      apiRequest,
      adminToken,
      'POST',
      `/api/hackathons/${hackathonId}/competition-categories`,
      {
        name: 'Best Use of AI',
        name_en: 'Best Use of AI',
        description: 'Rozwiązania oparte o sztuczną inteligencję.',
        submission_deadline: iso(24 * 60 * 60 * 1000),
        criteria: [
          { name: 'Pomysł', max_points: 10 },
          { name: 'Wykonanie', max_points: 10 },
        ],
      },
    )
    categories = await api(
      apiRequest,
      adminToken,
      'GET',
      `/api/hackathons/${hackathonId}/competition-categories`,
    )
  }
  const categoryId = asItems(categories)[0].public_id

  let agenda = await api(
    apiRequest,
    adminToken,
    'GET',
    `/api/hackathons/${hackathonId}/schedule`,
  )
  agenda = Array.isArray(agenda) ? agenda : (agenda.items ?? [])
  if (agenda.length === 0) {
    const start = new Date(new Date(demo.start_date).getTime() + 3600000)
    await api(
      apiRequest,
      adminToken,
      'POST',
      `/api/hackathons/${hackathonId}/schedule`,
      {
        title: 'Otwarcie wydarzenia',
        title_en: 'Opening ceremony',
        description: 'Powitanie uczestników i prezentacja zasad.',
        starts_at: start.toISOString(),
        ends_at: new Date(start.getTime() + 3600000).toISOString(),
        location: 'Aula główna',
        kind: 'talk',
      },
    )
    await api(
      apiRequest,
      adminToken,
      'POST',
      `/api/hackathons/${hackathonId}/schedule`,
      {
        title: 'Warsztaty: AI w praktyce',
        title_en: 'Workshop: AI in practice',
        description: 'Warsztaty z limitowaną liczbą miejsc.',
        starts_at: new Date(new Date(start).getTime() + 5400000).toISOString(),
        ends_at: new Date(new Date(start).getTime() + 10800000).toISOString(),
        location: 'Sala 2.15',
        kind: 'workshop',
        capacity: 20,
      },
    )
    agenda = await api(
      apiRequest,
      adminToken,
      'GET',
      `/api/hackathons/${hackathonId}/schedule`,
    )
  }

  let articles = await api(
    apiRequest,
    adminToken,
    'GET',
    `/api/hackathons/${hackathonId}/articles`,
  )
  articles = Array.isArray(articles) ? articles : (articles.items ?? [])
  if (articles.length === 0) {
    await api(
      apiRequest,
      adminToken,
      'POST',
      `/api/hackathons/${hackathonId}/articles`,
      {
        title: 'Witajcie na Hackathon Demo!',
        title_en: 'Welcome to Hackathon Demo!',
        content: 'Program startuje w piątek o 17:00. Obowiązuje regulamin dostępny w aplikacji.',
        content_en: 'The programme starts Friday at 5 PM.',
        is_published: true,
      },
    )
    articles = await api(
      apiRequest,
      adminToken,
      'GET',
      `/api/hackathons/${hackathonId}/articles`,
    )
  }

  let surveys = await api(
    apiRequest,
    adminToken,
    'GET',
    `/api/hackathons/${hackathonId}/surveys`,
  )
  surveys = Array.isArray(surveys) ? surveys : (surveys.items ?? [])
  if (surveys.length === 0) {
    await api(
      apiRequest,
      adminToken,
      'POST',
      `/api/hackathons/${hackathonId}/surveys`,
      {
        title: 'Jak oceniasz wydarzenie?',
        description: 'Twoja opinia pomoże nam ulepszyć kolejne edycje.',
        is_open: true,
        questions: [
          { question: 'Ogólna ocena wydarzenia', type: 'scale_1_5', required: true },
          { question: 'Co możemy poprawić?', type: 'text', required: false },
        ],
      },
    )
  }

  const annaRegistration = await api(
    apiRequest,
    annaToken,
    'GET',
    `/api/hackathons/${hackathonId}/registrations/mine`,
  ).catch(() => null)

  let jury = await api(
    apiRequest,
    adminToken,
    'GET',
    `/api/hackathons/${hackathonId}/jury`,
  ).catch(() => [])
  if (jury.length === 0) {
    await api(
      apiRequest,
      adminToken,
      'POST',
      `/api/hackathons/${hackathonId}/jury`,
      { email: 'juror@local.dev' },
    ).catch(async () => {
      await api(apiRequest, adminToken, 'POST', '/api/auth/register', {
        email: 'juror@local.dev',
        name: 'Jan Juror',
        password: 'Juror123!',
      }).catch(() => {})
      await api(
        apiRequest,
        adminToken,
        'POST',
        `/api/hackathons/${hackathonId}/jury`,
        { email: 'juror@local.dev' },
      ).catch(() => {})
    })
  }
  jury = await api(
    apiRequest,
    adminToken,
    'GET',
    `/api/hackathons/${hackathonId}/jury`,
  ).catch(() => [])
  if (jury.length > 0) {
    await api(
      apiRequest,
      adminToken,
      'POST',
      `/api/hackathons/${hackathonId}/jury/${jury[0].public_id}/assignments`,
      { category_public_id: categoryId },
    ).catch(() => {})
  }

  const ended = list.items.find(
    (item) => item.name === 'Zakończony Hackathon Demo',
  )
  const endedId = ended.public_id
  const janToken = await login(apiRequest, 'jan@local.dev', 'Participant123!')
  const olaToken = await login(apiRequest, 'ola@local.dev', 'Participant123!')
  await api(apiRequest, janToken, 'PATCH', '/api/auth/me', {
    name: 'Jan Participant',
    language: 'pl',
  }).catch(() => {})
  await api(apiRequest, olaToken, 'PATCH', '/api/auth/me', {
    name: 'Ola Participant',
    language: 'pl',
  }).catch(() => {})

  await api(
    apiRequest,
    adminToken,
    'PATCH',
    `/api/hackathons/${hackathonId}/competition-categories/${categoryId}`,
    { visible_from: iso(-60 * 60 * 1000) },
  ).catch(() => {})

  let endedCategories = await api(
    apiRequest,
    adminToken,
    'GET',
    `/api/hackathons/${endedId}/competition-categories`,
  )
  if (asItems(endedCategories).length === 0) {
    await api(
      apiRequest,
      adminToken,
      'POST',
      `/api/hackathons/${endedId}/competition-categories`,
      {
        name: 'Best Use of AI',
        name_en: 'Best Use of AI',
        description: 'Rozwiązania oparte o sztuczną inteligencję.',
        visible_from: ended.start_date,
        submission_deadline: new Date(
          new Date(ended.end_date).getTime() - 6 * 60 * 60 * 1000,
        ).toISOString(),
        criteria: [
          { name: 'Pomysł', max_points: 10 },
          { name: 'Wykonanie', max_points: 10 },
        ],
      },
    )
    endedCategories = await api(
      apiRequest,
      adminToken,
      'GET',
      `/api/hackathons/${endedId}/competition-categories`,
    )
  }
  const endedCategory = asItems(endedCategories)[0]

  const endedEntries = await api(
    apiRequest,
    janToken,
    'GET',
    `/api/hackathons/${endedId}/competition-categories/${endedCategory.public_id}/entries`,
  ).catch(() => ({ items: [] }))
  if ((endedEntries.items ?? []).length === 0) {
    await api(
      apiRequest,
      janToken,
      'POST',
      `/api/hackathons/${endedId}/competition-categories/${endedCategory.public_id}/entries`,
      { github_url: 'https://github.com/demo-druzyna/ai-project' },
    ).catch(() => {})
    await api(
      apiRequest,
      annaToken,
      'POST',
      `/api/hackathons/${endedId}/competition-categories/${endedCategory.public_id}/entries`,
      { github_url: 'https://github.com/anna-solo/smart-notes' },
    ).catch(() => {})
    await api(
      apiRequest,
      adminToken,
      'PATCH',
      `/api/hackathons/${endedId}/competition-categories/${endedCategory.public_id}`,
      { voting_enabled: true },
    ).catch(() => {})
  }

  const refreshedEntries = await api(
    apiRequest,
    adminToken,
    'GET',
    `/api/hackathons/${endedId}/competition-categories/${endedCategory.public_id}/entries`,
  )
  const janEntry = (refreshedEntries.items ?? []).find((item) =>
    item.github_url?.includes('demo-druzyna'),
  )
  if (janEntry && janEntry.score === null) {
    await api(
      apiRequest,
      adminToken,
      'PATCH',
      `/api/hackathons/${endedId}/competition-categories/${endedCategory.public_id}/entries/${janEntry.public_id}/evaluation`,
      {
        criterion_scores: [
          { name: 'Pomysł', points: 9 },
          { name: 'Wykonanie', points: 8 },
        ],
        score: 17,
        feedback: 'Bardzo dobra koncepcja i dopracowany prototyp.',
      },
    ).catch(() => {})
  }

  await api(
    apiRequest,
    olaToken,
    'POST',
    `/api/hackathons/${endedId}/competition-categories/${endedCategory.public_id}/votes`,
    { entry_public_id: janEntry?.public_id },
  ).catch(() => {})

  const teams = await api(
    apiRequest,
    adminToken,
    'GET',
    `/api/hackathons/${hackathonId}/teams`,
  )
  const seedSquad = (teams.items ?? []).find((item) => item.name === 'Seed Squad')
  if (seedSquad) {
    await api(
      apiRequest,
      adminToken,
      'PATCH',
      `/api/hackathons/${hackathonId}/teams/${seedSquad.public_id}/recruiting`,
      { recruiting: true },
    ).catch(() => {})
    await api(
      apiRequest,
      olaToken,
      'POST',
      `/api/hackathons/${hackathonId}/teams/${seedSquad.public_id}/applications`,
      { message: 'Jestem frontendowcem, szukam drużyny!' },
    ).catch(() => {})
  }

  const workshop = agenda.find(
    (item) => item.capacity !== null && item.capacity !== undefined,
  )
  if (workshop && workshop.capacity > 1) {
    await api(
      apiRequest,
      adminToken,
      'PATCH',
      `/api/hackathons/${hackathonId}/schedule/${workshop.public_id}`,
      { capacity: 1 },
    ).catch(() => {})
    await api(
      apiRequest,
      annaToken,
      'POST',
      `/api/hackathons/${hackathonId}/schedule/${workshop.public_id}/signup`,
    ).catch(() => {})
    await api(
      apiRequest,
      olaToken,
      'POST',
      `/api/hackathons/${hackathonId}/schedule/${workshop.public_id}/signup`,
    ).catch(() => {})
  }

  const questions = await api(
    apiRequest,
    olaToken,
    'GET',
    `/api/hackathons/${hackathonId}/questions`,
  ).catch(() => [])
  const olaAnswers = (Array.isArray(questions) ? questions : []).map((question) => ({
    question_public_id: question.public_id,
    answer: question.is_required ? 'Frontend i UI' : 'Dobrej zabawy',
  }))
  const olaRegistration = await api(
    apiRequest,
    olaToken,
    'POST',
    `/api/hackathons/${hackathonId}/registrations`,
    { answers: olaAnswers },
  ).catch(() => null)
  if (olaRegistration) {
    await api(
      apiRequest,
      adminToken,
      'PATCH',
      `/api/registrations/${olaRegistration.public_id}/status`,
      { status: 'accepted' },
    ).catch(() => {})
  }

  const janSurveys = await api(
    apiRequest,
    janToken,
    'GET',
    '/api/me/surveys',
  ).catch(() => [])
  const demoSurvey = (
    Array.isArray(janSurveys) ? janSurveys : janSurveys.items ?? []
  ).find((item) => item.title === 'Jak oceniasz wydarzenie?')
  if (demoSurvey && !demoSurvey.answered) {
    await api(
      apiRequest,
      janToken,
      'POST',
      `/api/surveys/${demoSurvey.public_id}/responses`,
      {
        answers: [{ answer: 4 }, { answer: 'Więcej czasu na warsztaty.' }],
      },
    ).catch(() => {})
  }

  return {
    browser,
    apiRequest,
    adminToken,
    annaToken,
    janToken,
    olaToken,
    hackathonId,
    endedId,
    endedCategory,
  }
}


async function run() {
  const {
    browser,
    apiRequest,
    adminToken,
    annaToken,
    janToken,
    olaToken,
    hackathonId,
    endedId,
    endedCategory,
  } = await main()

  const anonymous = await browser.newContext({
    viewport: { width: 1280, height: 820 },
    baseURL: BASE,
  })
  await anonymous.addInitScript(() => {
    window.localStorage.setItem('hackathon-manager-language', 'pl')
  })
  const anonPage = await anonymous.newPage()
  await anonPage.goto('/')
  await anonPage
    .getByRole('link', { name: 'Hackathon Demo', exact: true })
    .waitFor({ timeout: 15000 })
  await shot(anonPage, 'd01-hackathon-list')
  await anonPage.goto('/login')
  await shot(anonPage, 'd02-login')
  await anonPage.goto('/register')
  await shot(anonPage, 'd03-register')
  await anonPage.goto('/terms')
  await anonPage.getByText('Regulamin').first().waitFor({ timeout: 15000 }).catch(() => {})
  await shot(anonPage, 'd04-terms')
  await anonPage.goto(`/hackathons/${hackathonId}`)
  await anonPage.getByText('Podgląd publiczny').waitFor({ timeout: 15000 })
  await shot(anonPage, 'd05-public-details')
  await anonPage.getByRole('tab', { name: 'Harmonogram' }).click()
  await anonPage.getByText(/Otwarcie wydarzenia/).first().waitFor({ timeout: 15000 })
  await shot(anonPage, 'd06-public-agenda')
  await anonPage.getByRole('tab', { name: 'Aktualności' }).click()
  await anonPage.getByText(/Witajcie/).first().waitFor({ timeout: 15000 })
  await shot(anonPage, 'd07-public-news')
  await anonPage.getByRole('tab', { name: 'Kategorie' }).click()
  await anonPage.waitForTimeout(800)
  await shot(anonPage, 'd08-public-categories')
  await anonymous.close()

  const anna = await openSession(browser, apiRequest, 'anna@local.dev', 'Participant123!')
  const annaPage = anna.page
  await annaPage.goto(`/hackathons/${hackathonId}`)
  await annaPage.waitForTimeout(1200)
  await shot(annaPage, 'd09-participant-details')
  await annaPage.goto(`/hackathons/${hackathonId}/participant-area`)
  await annaPage.waitForTimeout(1200)
  await shot(annaPage, 'd10-participant-overview')
  await annaPage.getByRole('tab', { name: 'Aktualności' }).click()
  await annaPage.getByText(/Witajcie/).first().waitFor({ timeout: 15000 })
  await shot(annaPage, 'd11-participant-news')
  await annaPage.getByRole('tab', { name: 'Konkursy' }).click()
  await annaPage.getByText('Best Use of AI').waitFor({ timeout: 15000 }).catch(() => annaPage.waitForTimeout(1500))
  await shot(annaPage, 'd12-participant-competitions')
  await annaPage.getByRole('tab', { name: 'Harmonogram' }).click()
  await annaPage.getByText(/Warsztaty/).first().waitFor({ timeout: 15000 })
  await shot(annaPage, 'd13-participant-agenda')
  await annaPage.getByRole('tab', { name: 'Moje zasoby' }).click()
  await annaPage.waitForTimeout(800)
  await shot(annaPage, 'd14-participant-resources')
  await annaPage.getByRole('tab', { name: 'Tablica drużyn' }).click()
  await annaPage.waitForTimeout(800)
  await shot(annaPage, 'd15-teams-board')
  await annaPage.getByRole('tab', { name: 'Ankiety' }).click()
  await annaPage.getByText('Jak oceniasz wydarzenie?').waitFor({ timeout: 15000 }).catch(() => annaPage.waitForTimeout(1500))
  await shot(annaPage, 'd16-surveys')
  await annaPage.goto('/profile/settings')
  await annaPage.waitForTimeout(1500)
  await shot(annaPage, 'd17-profile-settings')
  await anna.context.close()

  const admin = await openSession(browser, apiRequest, 'admin@local.dev', 'Admin123!')
  const adminPage = admin.page
  await adminPage.goto('/hackathons/create')
  await adminPage.waitForTimeout(1200)
  await shot(adminPage, 'd18-create-hackathon')
  await adminPage.goto(`/hackathons/${hackathonId}`)
  await adminPage.waitForTimeout(1500)
  await shot(adminPage, 'd19-manager-info')
  await adminPage.getByRole('tab', { name: 'Współorganizatorzy' }).click()
  await adminPage.waitForTimeout(800)
  await shot(adminPage, 'd20-coorganizers')
  await adminPage.goto(`/hackathons/${hackathonId}/questions/setup`)
  await adminPage.waitForTimeout(1200)
  await shot(adminPage, 'd21-questions-setup')
  await adminPage.goto(`/hackathons/${hackathonId}/registrations`)
  await adminPage.waitForTimeout(1500)
  await shot(adminPage, 'd22-registrations')
  await adminPage.goto(`/hackathons/${hackathonId}`)
  await adminPage.getByRole('tab', { name: 'Drużyny' }).click()
  await adminPage.waitForTimeout(1000)
  await shot(adminPage, 'd23-manager-teams')
  await adminPage.getByRole('tab', { name: 'Aktualności' }).click()
  await adminPage.waitForTimeout(800)
  await shot(adminPage, 'd24-manager-articles')
  await adminPage.getByRole('button', { name: 'Dodaj wpis' }).click().catch(() => {})
  await adminPage.waitForTimeout(600)
  await shot(adminPage, 'd25-article-form')
  await adminPage.getByRole('tab', { name: 'Konkursy' }).click()
  await adminPage.getByText('Best Use of AI').waitFor({ timeout: 15000 }).catch(() => adminPage.waitForTimeout(1500))
  await shot(adminPage, 'd26-manager-competitions')
  await adminPage.getByRole('tab', { name: 'Harmonogram' }).click()
  await adminPage.waitForTimeout(800)
  await shot(adminPage, 'd27-manager-agenda')
  await adminPage.getByRole('tab', { name: 'Jury' }).click()
  await adminPage.waitForTimeout(1000)
  await shot(adminPage, 'd28-manager-jury')
  await adminPage.getByRole('tab', { name: 'Zadania' }).click()
  await adminPage.waitForTimeout(800)
  await shot(adminPage, 'd29-manager-tasks')
  await adminPage.getByRole('tab', { name: 'Statystyki' }).click()
  await adminPage.getByText('Statystyki hackathonu').waitFor({ timeout: 15000 })
  await adminPage.getByText('Łącznie').first().waitFor({ timeout: 15000 }).catch(() => {})
  await shot(adminPage, 'd30-manager-stats')
  await adminPage.getByRole('tab', { name: 'Ankiety' }).click()
  await adminPage.waitForTimeout(800)
  await shot(adminPage, 'd31-manager-surveys')
  await adminPage.getByRole('tab', { name: 'Certyfikaty' }).click()
  await adminPage.waitForTimeout(800)
  await shot(adminPage, 'd32-manager-certificates')
  await adminPage.goto(`/hackathons/${hackathonId}/attendance`)
  await adminPage.waitForTimeout(1200)
  await shot(adminPage, 'd33-attendance')

  const jan = await openSession(
    browser,
    apiRequest,
    'jan@local.dev',
    'Participant123!',
  )
  const janPage = jan.page
  await janPage.goto(`/hackathons/${endedId}/participant-area`)
  await janPage.getByRole('tab', { name: 'Konkursy' }).click()
  await janPage
    .getByText('Best Use of AI')
    .first()
    .waitFor({ timeout: 15000 })
    .catch(() => janPage.waitForTimeout(2000))
  await shot(janPage, 'd34-participant-categories-entries')
  await janPage
    .getByRole('button', { name: 'Pokaż zgłoszenia' })
    .first()
    .click()
    .catch(() => {})
  await janPage.waitForTimeout(800)
  await shot(janPage, 'd35-entries-list')
  await janPage
    .getByRole('button', { name: 'Pokaż ranking' })
    .first()
    .click()
    .catch(() => {})
  await janPage.waitForTimeout(800)
  await shot(janPage, 'd36-leaderboard')
  await jan.context.close()

  const ola = await openSession(
    browser,
    apiRequest,
    'ola@local.dev',
    'Participant123!',
  )
  const olaPage = ola.page
  await olaPage.goto(`/hackathons/${endedId}/participant-area`)
  await olaPage.getByRole('tab', { name: 'Konkursy' }).click()
  await olaPage
    .getByText('Głosowanie')
    .first()
    .waitFor({ timeout: 15000 })
    .catch(() => olaPage.waitForTimeout(2000))
  await shot(olaPage, 'd37-community-voting')
  await olaPage.goto(`/hackathons/${hackathonId}/participant-area`)
  await olaPage.getByRole('tab', { name: 'Harmonogram' }).click()
  await olaPage
    .getByText('W kolejce')
    .first()
    .waitFor({ timeout: 15000 })
    .catch(() => olaPage.waitForTimeout(2000))
  await shot(olaPage, 'd38-waitlist')
  await olaPage.getByRole('tab', { name: 'Tablica drużyn' }).click()
  await olaPage.waitForTimeout(800)
  await shot(olaPage, 'd39-teams-board-apply')
  await ola.context.close()

  const admin2 = await openSession(
    browser,
    apiRequest,
    'admin@local.dev',
    'Admin123!',
  )
  const evalPage = admin2.page
  await evalPage.goto(`/hackathons/${endedId}`)
  await evalPage.getByRole('tab', { name: 'Konkursy' }).click()
  await evalPage.getByText('Best Use of AI').first().waitFor({ timeout: 15000 })
  await evalPage
    .getByRole('button', { name: 'Pokaż zgłoszenia' })
    .first()
    .click()
  await evalPage.waitForTimeout(800)
  await shot(evalPage, 'd40-manager-entries')
  const evaluateButton = evalPage
    .getByRole('button', { name: /Oceń|Oceniaj/ })
    .first()
  await evaluateButton.click().catch(() => {})
  await evalPage.waitForTimeout(800)
  await shot(evalPage, 'd41-evaluation-form')

  await evalPage.goto(`/hackathons/${hackathonId}`)
  await evalPage.getByRole('tab', { name: 'Drużyny' }).click()
  await evalPage.waitForTimeout(800)
  const applicationsButton = evalPage
    .getByRole('button', { name: /Podania/ })
    .first()
  await applicationsButton.click().catch(() => {})
  await evalPage.waitForTimeout(800)
  await shot(evalPage, 'd42-team-applications')
  await evalPage.getByRole('tab', { name: 'Harmonogram' }).click()
  await evalPage.waitForTimeout(800)
  const signupsButton = evalPage
    .getByRole('button', { name: 'Zapisani' })
    .first()
  await signupsButton.click().catch(() => {})
  await evalPage.waitForTimeout(800)
  await shot(evalPage, 'd43-signups-dialog')
  await evalPage
    .getByRole('dialog')
    .getByRole('button', { name: 'Anuluj' })
    .click()
    .catch(() => {})
  await evalPage.waitForTimeout(500)
  await evalPage.getByRole('tab', { name: 'Ankiety' }).click()
  await evalPage.waitForTimeout(800)
  await evalPage
    .getByRole('button', { name: 'Wyniki' })
    .first()
    .click()
    .catch(() => {})
  await evalPage.waitForTimeout(800)
  await shot(evalPage, 'd44-survey-results')
  await admin2.context.close()

  const certificates = await api(
    apiRequest,
    adminToken,
    'GET',
    `/api/hackathons/${hackathonId}/certificates`,
  ).catch(() => ({ items: [] }))
  if (certificates.items.length > 0) {
    await adminPage.goto(`/certificates/${certificates.items[0].public_id}`)
    await adminPage.waitForTimeout(1000)
    await shot(adminPage, 'd45-certificate-valid')
  }
  await admin.context.close()

  await browser.close()
  console.log('ALL DONE')
}

run().catch((error) => {
  console.error(error)
  process.exit(1)
})
