import type {
  AddTeamMemberPayload,
  CreateTeamPayload,
  TeamApplication,
  TeamApplicationList,
  TeamCreated,
  TeamDetail,
  TeamList,
} from '../types'
import { apiRequest } from '../../../lib/api/client'

interface ListTeamsOptions {
  limit: number
  offset: number
  signal?: AbortSignal
}

export function listTeams(hackathonPublicId: string, { limit, offset, signal }: ListTeamsOptions) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  })
  return apiRequest<TeamList>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams?${params}`,
    { signal },
  )
}

export function createTeam(hackathonPublicId: string, data: CreateTeamPayload) {
  return apiRequest<TeamCreated>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function renameTeam(
  hackathonPublicId: string,
  teamPublicId: string,
  data: CreateTeamPayload,
) {
  return apiRequest<TeamDetail>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams/${encodeURIComponent(teamPublicId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function deleteTeam(hackathonPublicId: string, teamPublicId: string) {
  return apiRequest<void>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams/${encodeURIComponent(teamPublicId)}`,
    { method: 'DELETE' },
  )
}

export function addTeamMember(
  hackathonPublicId: string,
  teamPublicId: string,
  data: AddTeamMemberPayload,
) {
  return apiRequest<TeamDetail>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams/${encodeURIComponent(teamPublicId)}/members`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function removeTeamMember(
  hackathonPublicId: string,
  teamPublicId: string,
  registrationPublicId: string,
) {
  return apiRequest<void>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams/${encodeURIComponent(teamPublicId)}/members/${encodeURIComponent(registrationPublicId)}`,
    { method: 'DELETE' },
  )
}

export function setTeamRecruiting(
  hackathonPublicId: string,
  teamPublicId: string,
  recruiting: boolean,
) {
  return apiRequest<TeamCreated>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams/${encodeURIComponent(teamPublicId)}/recruiting`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recruiting }),
    },
  )
}

export function listTeamApplications(
  hackathonPublicId: string,
  teamPublicId: string,
) {
  return apiRequest<TeamApplicationList>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams/${encodeURIComponent(teamPublicId)}/applications`,
  )
}

export function decideTeamApplication(
  hackathonPublicId: string,
  teamPublicId: string,
  applicationPublicId: string,
  action: 'accept' | 'decline',
) {
  return apiRequest<TeamApplication>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/teams/${encodeURIComponent(teamPublicId)}/applications/${encodeURIComponent(applicationPublicId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    },
  )
}
