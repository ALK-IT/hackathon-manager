import { apiRequest } from '../../../lib/api/client'
import type { CompetitionCategory } from '../../competition/types'
import type { Juror, JurorList } from '../types'

export function listJurors(hackathonPublicId: string, signal?: AbortSignal) {
  return apiRequest<JurorList>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/jury`,
    { signal },
  )
}

export function createJuror(hackathonPublicId: string, data: { email: string }) {
  return apiRequest<Juror>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/jury`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function deleteJuror(hackathonPublicId: string, jurorPublicId: string) {
  return apiRequest<void>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/jury/${encodeURIComponent(jurorPublicId)}`,
    { method: 'DELETE' },
  )
}

export function assignCategory(
  hackathonPublicId: string,
  jurorPublicId: string,
  data: { category_public_id: string },
) {
  return apiRequest<void>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/jury/${encodeURIComponent(jurorPublicId)}/assignments`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function unassignCategory(
  hackathonPublicId: string,
  jurorPublicId: string,
  categoryPublicId: string,
) {
  return apiRequest<void>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/jury/${encodeURIComponent(jurorPublicId)}/assignments/${encodeURIComponent(categoryPublicId)}`,
    { method: 'DELETE' },
  )
}

export function listMyCategories(hackathonPublicId: string, signal?: AbortSignal) {
  return apiRequest<CompetitionCategory[]>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/jury/me/categories`,
    { signal },
  )
}
