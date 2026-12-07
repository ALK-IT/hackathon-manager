import type {
  ScheduleItem,
  ScheduleItemPayload,
  ScheduleSignupList,
  ScheduleSignupResult,
} from '../types'
import { apiRequest, downloadApiFile } from '../../../lib/api/client'

export function getSchedule(hackathonPublicId: string, signal?: AbortSignal) {
  return apiRequest<ScheduleItem[]>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/schedule`,
    { signal },
  )
}

export function createScheduleItem(hackathonPublicId: string, data: ScheduleItemPayload) {
  return apiRequest<ScheduleItem>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/schedule`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function updateScheduleItem(
  hackathonPublicId: string,
  itemPublicId: string,
  data: ScheduleItemPayload,
) {
  return apiRequest<ScheduleItem>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/schedule/${encodeURIComponent(itemPublicId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function deleteScheduleItem(hackathonPublicId: string, itemPublicId: string) {
  return apiRequest<void>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/schedule/${encodeURIComponent(itemPublicId)}`,
    { method: 'DELETE' },
  )
}

export function signUpForScheduleItem(hackathonPublicId: string, itemPublicId: string) {
  return apiRequest<ScheduleSignupResult>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/schedule/${encodeURIComponent(itemPublicId)}/signup`,
    { method: 'POST' },
  )
}

export function cancelScheduleSignup(hackathonPublicId: string, itemPublicId: string) {
  return apiRequest<void>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/schedule/${encodeURIComponent(itemPublicId)}/signup`,
    { method: 'DELETE' },
  )
}

export function listScheduleSignups(hackathonPublicId: string, itemPublicId: string) {
  return apiRequest<ScheduleSignupList>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/schedule/${encodeURIComponent(itemPublicId)}/signups`,
  )
}

export function downloadScheduleIcs(hackathonPublicId: string) {
  return downloadApiFile(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/schedule/schedule.ics`,
    `schedule-${hackathonPublicId}.ics`,
  )
}
