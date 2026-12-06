import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getHackathonStats } from '../api/statsApi'
import type { HackathonStats } from '../types'
import { StatsPanel } from './StatsPanel'

vi.mock('../api/statsApi', () => ({
  getHackathonStats: vi.fn(),
}))

const stats: HackathonStats = {
  registrations: {
    total: 42,
    pending: 5,
    accepted: 30,
    rejected: 7,
    withdrawn: 0,
    daily: [
      { date: '2030-05-01', count: 4 },
      { date: '2030-05-02', count: 10 },
      { date: '2030-05-03', count: 8 },
    ],
  },
  attendance: {
    checked_in: 24,
    accepted: 30,
    checked_in_percentage: 80,
  },
  teams: {
    total: 6,
    full: 3,
    with_free_seats: 3,
    average_size: 4.5,
  },
  competition_categories: [
    {
      public_id: 'category-1',
      name: 'Najlepszy bot',
      entries: 5,
      evaluated: 2,
      average_score: 17.5,
      votes: 12,
    },
  ],
  tasks: [
    {
      public_id: 'task-1',
      title: 'Zadanie główne',
      submissions: 6,
      evaluated: 4,
    },
  ],
  resources: {
    items_total: 10,
    items_assigned: 6,
    items_available: 4,
  },
}

describe('StatsPanel', () => {
  beforeEach(() => vi.resetAllMocks())

  it('renders KPI values, daily chart, and tables from the stats response', async () => {
    vi.mocked(getHackathonStats).mockResolvedValue(stats)
    render(<StatsPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Statystyki hackathonu')).toBeInTheDocument()
    expect(getHackathonStats).toHaveBeenCalledWith('hackathon-id', expect.anything())

    expect(screen.getByText('42')).toBeInTheDocument()
    expect(screen.getByText('24 / 30')).toBeInTheDocument()
    expect(screen.getByText('80,0%')).toBeInTheDocument()
    expect(screen.getByText('4,5')).toBeInTheDocument()
    expect(screen.getByText('17,5')).toBeInTheDocument()

    expect(screen.getByText('Najlepszy bot')).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getByText('Zadanie główne')).toBeInTheDocument()

    const bars = screen.getAllByRole('img')
    expect(bars).toHaveLength(3)
    expect(bars[0]).toHaveAttribute('aria-label', '1 maj: 4')
  })

  it('shows the error alert when the stats request fails', async () => {
    vi.mocked(getHackathonStats).mockRejectedValue(new Error('boom'))
    render(<StatsPanel hackathonPublicId="hackathon-id" />)

    expect(
      await screen.findByText('Nie udało się pobrać statystyk. Spróbuj ponownie.'),
    ).toBeInTheDocument()
  })
})
