import type { APIRequestContext } from '@playwright/test'

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8000'

export interface SeededState {
  adminToken: string
  hackathonId: string
  workshopItemId: string
  teamId: string
  annaRegistrationId: string
  olaRegistrationId: string
  surveyTitle: string
}

export async function apiLogin(
  request: APIRequestContext,
  email: string,
  password: string,
): Promise<string> {
  const response = await request.post(`${API_URL}/api/auth/login`, {
    form: { username: email, password },
  })
  if (!response.ok()) {
    throw new Error(`API login failed for ${email}: ${response.status()}`)
  }
  const body = (await response.json()) as { access_token: string }
  return body.access_token
}

export async function api<T>(
  request: APIRequestContext,
  token: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  data?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  }
  if (data !== undefined) {
    headers['content-type'] = 'application/json'
  }
  console.log(`[seed] ${method} ${path}`)
  const response = await request.fetch(`${API_URL}${path}`, {
    method,
    headers,
    data: data === undefined ? undefined : JSON.stringify(data),
  })
  if (!response.ok()) {
    const body = await response.text()
    throw new Error(`API ${method} ${path} failed: ${response.status()} ${body}`)
  }
  if (response.status() === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

export async function apiStatus(
  request: APIRequestContext,
  token: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  data?: unknown,
): Promise<number> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  }
  if (data !== undefined) {
    headers['content-type'] = 'application/json'
  }
  const response = await request.fetch(`${API_URL}${path}`, {
    method,
    headers,
    data: data === undefined ? undefined : JSON.stringify(data),
  })
  return response.status()
}

export async function seedFlowData(
  request: APIRequestContext,
): Promise<SeededState> {
  const adminToken = await apiLogin(request, 'admin@local.dev', 'Admin123!')
  await api(request, adminToken, 'PATCH', '/api/auth/me', { name: 'Local Admin', language: 'en' })
  const runId = Date.now().toString(36)
  const now = Date.now()
  const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString()

  const hackathon = await api<{ public_id: string }>(
    request,
    adminToken,
    'POST',
    '/api/hackathons',
    {
      name: `E2E Hackathon ${runId}`,
      description: 'Hackathon created by the E2E suite.',
      start_date: iso(60 * 60 * 1000),
      end_date: iso(48 * 60 * 60 * 1000),
      registration_opens_at: iso(-48 * 60 * 60 * 1000),
      registration_deadline: iso(30 * 60 * 1000),
      capacity: 50,
      max_team_size: 3,
      teams_enabled: true,
    },
  )

  const workshop = await api<{ public_id: string }>(
    request,
    adminToken,
    'POST',
    `/api/hackathons/${hackathon.public_id}/schedule`,
    {
      title: `Workshop E2E ${runId}`,
      title_en: `E2E Workshop ${runId}`,
      description: 'Capacity-limited workshop for the E2E suite.',
      starts_at: iso(2 * 60 * 60 * 1000),
      ends_at: iso(3 * 60 * 60 * 1000),
      kind: 'workshop',
      capacity: 1,
    },
  )

  await api(
    request,
    adminToken,
    'POST',
    `/api/hackathons/${hackathon.public_id}/articles`,
    {
      title: `Welcome to E2E ${runId}`,
      content: 'Announcement published immediately by the E2E suite.',
      is_announcement: true,
    },
  )

  await api(
    request,
    adminToken,
    'POST',
    `/api/hackathons/${hackathon.public_id}/competition-categories`,
    {
      name: `E2E Category ${runId}`,
      description: 'Category for the E2E suite.',
      submission_deadline: iso(24 * 60 * 60 * 1000),
    },
  )

  await api(
    request,
    adminToken,
    'POST',
    `/api/hackathons/${hackathon.public_id}/surveys`,
    {
      title: `E2E Survey ${runId}`,
      description: 'Tell us what you think.',
      is_open: true,
      questions: [
        {
          question: 'How was the event overall?',
          type: 'scale_1_5',
          required: true,
        },
        {
          question: 'What can we improve?',
          type: 'text',
          required: false,
        },
      ],
    },
  )

  const annaRegistration = await api<{ public_id: string }>(
    request,
    await apiLogin(request, 'anna@local.dev', 'Participant123!'),
    'POST',
    `/api/hackathons/${hackathon.public_id}/registrations`,
    { team: { action: 'create', name: `E2E Team ${runId}` } },
  )

  const olaToken = await apiLogin(request, 'ola@local.dev', 'Participant123!')
  const olaRegistration = await api<{ public_id: string }>(
    request,
    olaToken,
    'POST',
    `/api/hackathons/${hackathon.public_id}/registrations`,
    {},
  )

  await api(
    request,
    adminToken,
    'PATCH',
    `/api/registrations/${annaRegistration.public_id}/status`,
    { status: 'accepted' },
  )
  await api(
    request,
    adminToken,
    'PATCH',
    `/api/registrations/${olaRegistration.public_id}/status`,
    { status: 'accepted' },
  )

  const teams = await api<{ items: Array<{ public_id: string; name: string }> }>(
    request,
    adminToken,
    'GET',
    `/api/hackathons/${hackathon.public_id}/teams`,
  )
  const team = teams.items.find((item) => item.name === `E2E Team ${runId}`)
  if (team) {
    await api(
      request,
      adminToken,
      'PATCH',
      `/api/hackathons/${hackathon.public_id}/teams/${team.public_id}/recruiting`,
      { recruiting: true },
    )
  }

  return {
    adminToken,
    surveyTitle: `E2E Survey ${runId}`,
    hackathonId: hackathon.public_id,
    workshopItemId: workshop.public_id,
    teamId: team?.public_id ?? '',
    annaRegistrationId: annaRegistration.public_id,
    olaRegistrationId: olaRegistration.public_id,
  }
}
