import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cancelScheduleSignup, signUpForScheduleItem } from '../api/scheduleApi'
import type { ScheduleItem } from '../types'
import { ApiError } from '../../../lib/api/client'
import { ScheduleTimeline } from './ScheduleTimeline'

vi.mock('../api/scheduleApi', () => ({
  cancelScheduleSignup: vi.fn(),
  downloadScheduleIcs: vi.fn(),
  listScheduleSignups: vi.fn(),
  signUpForScheduleItem: vi.fn(),
}))

const item: ScheduleItem = {
  public_id: 'item-1',
  title: 'Warsztaty z Reacta',
  description: null,
  starts_at: '2030-06-01T09:00:00Z',
  ends_at: '2030-06-01T10:00:00Z',
  location: null,
  kind: 'workshop',
  capacity: 20,
  registration_opens: true,
  signups_count: 5,
  created_at: '2030-05-01T10:00:00Z',
  updated_at: '2030-05-01T10:00:00Z',
}

describe('ScheduleTimeline signups', () => {
  beforeEach(() => vi.resetAllMocks())

  function ScheduleStateWrapper() {
    const [currentItems, setCurrentItems] = useState<ScheduleItem[]>([item])
    return (
      <ScheduleTimeline
        items={currentItems}
        now={Date.parse('2030-05-15T12:00:00Z')}
        hackathonPublicId="hackathon-id"
        onItemChange={(changed) =>
          setCurrentItems((current) =>
            current.map((entry) =>
              entry.public_id === changed.public_id ? changed : entry,
            ),
          )
        }
      />
    )
  }

  it('shows capacity and posts a signup that toggles the button to withdraw', async () => {
    vi.mocked(signUpForScheduleItem).mockResolvedValue({
      status: 'signed_up',
      position: null,
    })
    render(<ScheduleStateWrapper />)

    expect(screen.getByText('5/20 miejsc')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz się' }))

    await waitFor(() =>
      expect(signUpForScheduleItem).toHaveBeenCalledWith('hackathon-id', 'item-1'),
    )
    expect(await screen.findByRole('button', { name: 'Wypisz się' })).toBeInTheDocument()
    expect(screen.getByText('Zapisany')).toBeInTheDocument()
    expect(screen.getByText('6/20 miejsc')).toBeInTheDocument()
  })

  it('renders the waitlist position when the signup is waitlisted', async () => {
    vi.mocked(signUpForScheduleItem).mockResolvedValue({
      status: 'waitlisted',
      position: 1,
    })
    render(<ScheduleStateWrapper />)

    fireEvent.click(screen.getByRole('button', { name: 'Zapisz się' }))

    await waitFor(() =>
      expect(signUpForScheduleItem).toHaveBeenCalledWith('hackathon-id', 'item-1'),
    )
    expect(await screen.findByText('W kolejce (pozycja 1)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Wypisz się' })).toBeInTheDocument()
    expect(screen.getByText('5/20 miejsc')).toBeInTheDocument()
  })

  it('withdraws the signup with DELETE and toggles back', async () => {
    vi.mocked(signUpForScheduleItem).mockResolvedValue({
      status: 'signed_up',
      position: null,
    })
    vi.mocked(cancelScheduleSignup).mockResolvedValue(undefined)
    render(<ScheduleStateWrapper />)

    fireEvent.click(screen.getByRole('button', { name: 'Zapisz się' }))
    await screen.findByRole('button', { name: 'Wypisz się' })

    fireEvent.click(screen.getByRole('button', { name: 'Wypisz się' }))
    await waitFor(() =>
      expect(cancelScheduleSignup).toHaveBeenCalledWith('hackathon-id', 'item-1'),
    )
    expect(await screen.findByRole('button', { name: 'Zapisz się' })).toBeInTheDocument()
    expect(screen.getByText('5/20 miejsc')).toBeInTheDocument()
  })

  it('treats SCHEDULE_ALREADY_SIGNED_UP as a signed-up state', async () => {
    vi.mocked(signUpForScheduleItem).mockRejectedValue(
      new ApiError(409, { error_code: 'SCHEDULE_ALREADY_SIGNED_UP' }),
    )
    render(
      <ScheduleTimeline
        items={[item]}
        now={Date.parse('2030-05-15T12:00:00Z')}
        hackathonPublicId="hackathon-id"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Zapisz się' }))
    expect(await screen.findByRole('button', { name: 'Wypisz się' })).toBeInTheDocument()
  })

  it('shows the closed state and no button when registration is closed', () => {
    render(
      <ScheduleTimeline
        items={[{ ...item, registration_opens: false }]}
        now={Date.parse('2030-05-15T12:00:00Z')}
        hackathonPublicId="hackathon-id"
      />,
    )

    expect(screen.getByText('Zapisy zamknięte')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Zapisz się' })).not.toBeInTheDocument()
  })

  it('shows the fully booked badge but still allows joining the waitlist', () => {
    render(
      <ScheduleTimeline
        items={[{ ...item, signups_count: 20 }]}
        now={Date.parse('2030-05-15T12:00:00Z')}
        hackathonPublicId="hackathon-id"
      />,
    )

    expect(screen.getByText('20/20 miejsc')).toBeInTheDocument()
    expect(screen.getByText('Brak miejsc')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Zapisz się' }),
    ).toBeInTheDocument()
  })

  it('shows no signup controls in manager mode', () => {
    render(
      <ScheduleTimeline
        items={[item]}
        now={Date.parse('2030-05-15T12:00:00Z')}
        hackathonPublicId="hackathon-id"
        isManager
      />,
    )

    expect(screen.queryByRole('button', { name: 'Zapisz się' })).not.toBeInTheDocument()
  })
})
