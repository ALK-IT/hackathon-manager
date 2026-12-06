import type {
  CompetitionCategory,
  CompetitionCategoryPayload,
  CompetitionEntry,
  CompetitionEntryList,
  CompetitionEntryPayload,
  CompetitionEvaluation,
  CompetitionEvaluationPayload,
  CompetitionLeaderboard,
  CompetitionVote,
} from '../types'
import { apiRequest } from '../../../lib/api/client'

export function listCategories(hackathonPublicId: string, signal?: AbortSignal) {
  return apiRequest<CompetitionCategory[]>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories`,
    { signal },
  )
}

export function createCategory(hackathonPublicId: string, data: CompetitionCategoryPayload) {
  return apiRequest<CompetitionCategory>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function updateCategory(
  hackathonPublicId: string,
  categoryPublicId: string,
  data: CompetitionCategoryPayload,
) {
  return apiRequest<CompetitionCategory>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories/${encodeURIComponent(categoryPublicId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function deleteCategory(hackathonPublicId: string, categoryPublicId: string) {
  return apiRequest<void>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories/${encodeURIComponent(categoryPublicId)}`,
    { method: 'DELETE' },
  )
}

export function upsertEntry(
  hackathonPublicId: string,
  categoryPublicId: string,
  data: CompetitionEntryPayload,
) {
  return apiRequest<CompetitionEntry>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories/${encodeURIComponent(categoryPublicId)}/entries`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function listEntries(
  hackathonPublicId: string,
  categoryPublicId: string,
  signal?: AbortSignal,
) {
  return apiRequest<CompetitionEntryList>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories/${encodeURIComponent(categoryPublicId)}/entries`,
    { signal },
  )
}

export function getOwnEntry(
  hackathonPublicId: string,
  categoryPublicId: string,
  signal?: AbortSignal,
) {
  return apiRequest<CompetitionEntry>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories/${encodeURIComponent(categoryPublicId)}/entries/mine`,
    { signal },
  )
}

export function evaluateEntry(
  hackathonPublicId: string,
  categoryPublicId: string,
  entryPublicId: string,
  data: CompetitionEvaluationPayload,
) {
  return apiRequest<CompetitionEvaluation>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories/${encodeURIComponent(categoryPublicId)}/entries/${encodeURIComponent(entryPublicId)}/evaluation`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function getCategoryLeaderboard(
  hackathonPublicId: string,
  categoryPublicId: string,
  signal?: AbortSignal,
) {
  return apiRequest<CompetitionLeaderboard>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories/${encodeURIComponent(categoryPublicId)}/leaderboard`,
    { signal },
  )
}

export function castVote(
  hackathonPublicId: string,
  categoryPublicId: string,
  data: { entry_public_id: string },
) {
  return apiRequest<CompetitionVote>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories/${encodeURIComponent(categoryPublicId)}/votes`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function getOwnVote(hackathonPublicId: string, categoryPublicId: string, signal?: AbortSignal) {
  return apiRequest<CompetitionVote>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories/${encodeURIComponent(categoryPublicId)}/votes/mine`,
    { signal },
  )
}

export function retractVote(hackathonPublicId: string, categoryPublicId: string) {
  return apiRequest<void>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/competition-categories/${encodeURIComponent(categoryPublicId)}/votes/mine`,
    { method: 'DELETE' },
  )
}
