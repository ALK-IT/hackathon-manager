import type { TeamApplication, TeamBoard } from '../types'
import { apiRequest } from '../../../lib/api/client'

export function getTeamBoard(hackathonPublicId: string, signal?: AbortSignal) {
  return apiRequest<TeamBoard>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams/board`,
    { signal },
  )
}

export function applyToTeam(
  hackathonPublicId: string,
  teamPublicId: string,
  data: { message?: string },
) {
  return apiRequest<TeamApplication>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams/${encodeURIComponent(teamPublicId)}/applications`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function withdrawTeamApplication(hackathonPublicId: string, teamPublicId: string) {
  return apiRequest<void>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams/${encodeURIComponent(teamPublicId)}/applications/mine`,
    { method: 'DELETE' },
  )
}
