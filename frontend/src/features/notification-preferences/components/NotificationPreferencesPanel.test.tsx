import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '../api/notificationPreferencesApi'
import type { NotificationPreferences } from '../types'
import { NotificationPreferencesPanel } from './NotificationPreferencesPanel'

vi.mock('../api/notificationPreferencesApi', () => ({
  getNotificationPreferences: vi.fn(),
  updateNotificationPreferences: vi.fn(),
}))

const preferences: NotificationPreferences = {
  items: [
    { kind: 'registration_status_changed', in_app: true, email: true },
    { kind: 'article_published', in_app: true, email: false },
    { kind: 'competition_category_published', in_app: true, email: false },
    { kind: 'team_changed', in_app: true, email: false },
    { kind: 'schedule_item_added', in_app: false, email: false },
  ],
}

describe('NotificationPreferencesPanel', () => {
  beforeEach(() => vi.resetAllMocks())

  it('renders preferences and toggling a switch PATCHes the preference', async () => {
    vi.mocked(getNotificationPreferences).mockResolvedValue(preferences)
    vi.mocked(updateNotificationPreferences).mockResolvedValue(preferences)
    render(<NotificationPreferencesPanel />)

    expect(await screen.findByText('Powiadomienia')).toBeInTheDocument()
    expect(screen.getByText('Zmiana statusu zgłoszenia')).toBeInTheDocument()
    expect(screen.getByText('Nowa aktualność')).toBeInTheDocument()
    expect(screen.getByText('Nowa kategoria konkursowa')).toBeInTheDocument()
    expect(screen.getByText('Zmiana w drużynie')).toBeInTheDocument()
    expect(screen.getByText('Nowy punkt harmonogramu')).toBeInTheDocument()

    const inAppSwitch = screen.getByRole('switch', {
      name: 'preference-in-app-schedule_item_added',
    })
    expect(inAppSwitch).toHaveAttribute('aria-checked', 'false')

    vi.mocked(updateNotificationPreferences).mockResolvedValue({
      items: preferences.items.map((item) =>
        item.kind === 'schedule_item_added' ? { ...item, in_app: true } : item,
      ),
    })
    fireEvent.click(inAppSwitch)

    await waitFor(() =>
      expect(updateNotificationPreferences).toHaveBeenCalledWith([
        { kind: 'schedule_item_added', in_app: true, email: false },
      ]),
    )
  })

  it('reverts the switch when saving fails', async () => {
    vi.mocked(getNotificationPreferences).mockResolvedValue(preferences)
    vi.mocked(updateNotificationPreferences).mockRejectedValue(new Error('fail'))
    render(<NotificationPreferencesPanel />)

    const emailSwitch = await screen.findByRole('switch', {
      name: 'preference-email-article_published',
    })
    expect(emailSwitch).toHaveAttribute('aria-checked', 'false')

    fireEvent.click(emailSwitch)

    expect(
      await screen.findByText('Nie udało się zapisać ustawień powiadomień.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('switch', { name: 'preference-email-article_published' }),
    ).toHaveAttribute('aria-checked', 'false')
  })
})
