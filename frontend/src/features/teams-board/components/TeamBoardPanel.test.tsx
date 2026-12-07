import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyToTeam,
  getTeamBoard,
  withdrawTeamApplication,
} from '../api/teamBoardApi'
import { ApiError } from '../../../lib/api/client'
import { TeamBoardPanel } from './TeamBoardPanel'

vi.mock('../api/teamBoardApi', () => ({
  applyToTeam: vi.fn(),
  getTeamBoard: vi.fn(),
  withdrawTeamApplication: vi.fn(),
}))

const board = {
  items: [
    {
      public_id: 'team-1',
      name: 'Drużyna Alfa',
      members: 2,
      max_team_size: 4,
      free_seats: 2,
    },
    {
      public_id: 'team-2',
      name: 'Drużyna Beta',
      members: 4,
      max_team_size: 4,
      free_seats: 0,
    },
  ],
}

const application = {
  public_id: 'application-1',
  user_public_id: 'user-1',
  name: 'Jan Kowalski',
  email: 'jan@example.com',
  status: 'pending',
  message: 'Chcę dołączyć',
  created_at: '2030-05-01T10:00:00Z',
}

describe('TeamBoardPanel', () => {
  beforeEach(() => vi.resetAllMocks())

  it('lists board teams and applies to a team, then withdraws the application', async () => {
    vi.mocked(getTeamBoard).mockResolvedValue(board)
    vi.mocked(applyToTeam).mockResolvedValue(application)
    vi.mocked(withdrawTeamApplication).mockResolvedValue(undefined)
    render(<TeamBoardPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Drużyna Alfa')).toBeInTheDocument()
    expect(screen.getByText('Drużyna Beta')).toBeInTheDocument()
    expect(screen.getByText('2/4 miejsc')).toBeInTheDocument()
    expect(screen.getByText('2 wolne miejsca')).toBeInTheDocument()
    expect(screen.getByText('0 wolne miejsca')).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: 'Aplikuj' })[0])
    fireEvent.click(
      await screen.findByRole('button', { name: 'Wyślij podanie' }),
    )

    await waitFor(() =>
      expect(applyToTeam).toHaveBeenCalledWith('hackathon-id', 'team-1', {
        message: undefined,
      }),
    )
    expect(await screen.findByText('Podanie zostało wysłane.')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Wycofaj podanie' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Wycofaj podanie' }))
    await waitFor(() =>
      expect(withdrawTeamApplication).toHaveBeenCalledWith('hackathon-id', 'team-1'),
    )
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Aplikuj' }).length).toBe(2),
    )
  })

  it('marks the team as applied on 409 TEAM_APPLICATION_EXISTS', async () => {
    vi.mocked(getTeamBoard).mockResolvedValue(board)
    vi.mocked(applyToTeam).mockRejectedValue(
      new ApiError(409, { error_code: 'TEAM_APPLICATION_EXISTS' }),
    )
    render(<TeamBoardPanel hackathonPublicId="hackathon-id" />)

    fireEvent.click((await screen.findAllByRole('button', { name: 'Aplikuj' }))[0])
    fireEvent.click(
      await screen.findByRole('button', { name: 'Wyślij podanie' }),
    )

    expect(await screen.findByText('Już aplikowałeś do tej drużyny.')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Wycofaj podanie' }),
    ).toBeInTheDocument()
  })

  it('shows the empty state when no team recruits', async () => {
    vi.mocked(getTeamBoard).mockResolvedValue({ items: [] })
    render(<TeamBoardPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Brak drużyn rekrutujących.')).toBeInTheDocument()
  })
})
