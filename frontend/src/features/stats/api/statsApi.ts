import type { HackathonStats } from '../types'
import { apiRequest } from '../../../lib/api/client'

export function getHackathonStats(hackathonPublicId: string, signal?: AbortSignal) {
  return apiRequest<HackathonStats>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/stats`,
    { signal },
  )
}
