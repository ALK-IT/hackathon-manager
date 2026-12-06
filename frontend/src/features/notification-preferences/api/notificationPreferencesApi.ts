import { apiRequest } from '../../../lib/api/client'
import type {
  NotificationPreferenceInput,
  NotificationPreferences,
} from '../types'

export function getNotificationPreferences(signal?: AbortSignal) {
  return apiRequest<NotificationPreferences>('/api/me/notification-preferences', { signal })
}

export function updateNotificationPreferences(
  preferences: NotificationPreferenceInput[],
) {
  return apiRequest<NotificationPreferences>('/api/me/notification-preferences', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preferences }),
  })
}
