import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addTeamMember,
  createTeam,
  deleteTeam,
  listTeamApplications,
  listTeams,
  removeTeamMember,
  renameTeam,
} from '../api/teamManagerApi'
import { getTeamBoard } from '../../teams-board/api/teamBoardApi'
import { getManagedRegistrations } from '../../registration/managementApi'
import { ApiError } from '../../../lib/api/client'
import type { TeamDetail, TeamList } from '../types'
import { TeamManagerPanel } from './TeamManagerPanel'

vi.mock('../api/teamManagerApi', () => ({
  addTeamMember: vi.fn(),
  createTeam: vi.fn(),
  decideTeamApplication: vi.fn(),
  deleteTeam: vi.fn(),
  listTeamApplications: vi.fn().mockResolvedValue({ items: [] }),
  listTeams: vi.fn(),
  removeTeamMember: vi.fn(),
  renameTeam: vi.fn(),
  setTeamRecruiting: vi.fn(),
}))

vi.mock('../../teams-board/api/teamBoardApi', () => ({
  getTeamBoard: vi.fn().mockResolvedValue({ items: [] }),
  applyToTeam: vi.fn(),
  withdrawTeamApplication: vi.fn(),
}))

vi.mock('../../registration/managementApi', () => ({
  getManagedRegistrations: vi.fn(),
}))

const team: TeamDetail = {
  public_id: 'team-1',
  name: 'Drużyna Alfa',
  join_code: 'ALFA123',
  participants: [{ public_id: 'registration-1', name: 'Anna Kowalska' }],
}

const teamList: TeamList = {
  items: [team],
  total: 1,
  limit: 100,
  offset: 0,
}

const registrations = [
  {
    public_id: 'registration-2',
    status: 'accepted' as const,
    user: { public_id: 'user-2', name: 'Jan Nowak', email: 'jan@example.com' },
    team: null,
    answers: [],
  },
  {
    public_id: 'registration-3',
    status: 'pending' as const,
    user: { public_id: 'user-3', name: 'Ola Ktos', email: 'ola@example.com' },
    team: null,
    answers: [],
  },
]

describe('TeamManagerPanel', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(getTeamBoard).mockResolvedValue({ items: [] })
    vi.mocked(listTeamApplications).mockResolvedValue({ items: [] })
  })

  it('lists teams with members and join code', async () => {
    vi.mocked(listTeams).mockResolvedValue(teamList)
    vi.mocked(getManagedRegistrations).mockResolvedValue(registrations)
    render(<TeamManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Drużyna Alfa')).toBeInTheDocument()
    expect(screen.getByText('Członkowie: 1')).toBeInTheDocument()
    expect(screen.getByText('Kod dołączenia: ALFA123')).toBeInTheDocument()
    expect(screen.getByText('Anna Kowalska')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Wypisz z drużyny' })).toBeInTheDocument()
    expect(listTeams).toHaveBeenCalledWith('hackathon-id', { limit: 100, offset: 0, signal: expect.any(AbortSignal) })
  })

  it('creates a team through the form', async () => {
    vi.mocked(listTeams).mockResolvedValue({ ...teamList, items: [] })
    vi.mocked(getManagedRegistrations).mockResolvedValue([])
    vi.mocked(createTeam).mockResolvedValue({
      public_id: 'team-2',
      name: 'Drużyna Beta',
      join_code: 'BETA456',
    })
    render(<TeamManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Brak drużyn.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Nazwa drużyny', { selector: '#new-team-name' }), {
      target: { value: 'Drużyna Beta' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Dodaj drużynę' }))

    expect(await screen.findByText(/Drużyna została dodana. Kod dołączenia: BETA456/)).toBeInTheDocument()
    expect(createTeam).toHaveBeenCalledWith('hackathon-id', { name: 'Drużyna Beta' })
    expect(screen.getByText('Drużyna Beta')).toBeInTheDocument()
  })

  it('moves an accepted participant to a team', async () => {
    vi.mocked(listTeams).mockResolvedValue(teamList)
    vi.mocked(getManagedRegistrations).mockResolvedValue(registrations)
    vi.mocked(addTeamMember).mockResolvedValue({
      public_id: 'team-1',
      name: 'Drużyna Alfa',
      participants: [
        { public_id: 'registration-1', name: 'Anna Kowalska' },
        { public_id: 'registration-2', name: 'Jan Nowak' },
      ],
    })
    render(<TeamManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Drużyna Alfa')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Przenieś uczestnika'), {
      target: { value: 'registration-2' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Przenieś uczestnika' }))

    expect(await screen.findByText('Uczestnik został przeniesiony.')).toBeInTheDocument()
    expect(addTeamMember).toHaveBeenCalledWith('hackathon-id', 'team-1', {
      registration_public_id: 'registration-2',
    })
    expect(screen.getAllByText('Jan Nowak').length).toBe(2)
    expect(screen.getByText('Członkowie: 2')).toBeInTheDocument()
  })

  it('shows the team full error when moving to a full team', async () => {
    vi.mocked(listTeams).mockResolvedValue(teamList)
    vi.mocked(getManagedRegistrations).mockResolvedValue(registrations)
    vi.mocked(addTeamMember).mockRejectedValue(
      new ApiError(409, { error_code: 'TEAM_FULL' }),
    )
    render(<TeamManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Drużyna Alfa')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Przenieś uczestnika'), {
      target: { value: 'registration-2' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Przenieś uczestnika' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Drużyna pełna.')
  })

  it('renames a team inline', async () => {
    vi.mocked(listTeams).mockResolvedValue(teamList)
    vi.mocked(getManagedRegistrations).mockResolvedValue(registrations)
    vi.mocked(renameTeam).mockResolvedValue(team)
    render(<TeamManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Drużyna Alfa')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Zmień nazwę' }))

    fireEvent.change(screen.getByLabelText('Nazwa drużyny', { selector: '#team-rename-team-1' }), {
      target: { value: 'Drużyna Gamma' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz' }))

    expect(await screen.findByText('Nazwa drużyny została zmieniona.')).toBeInTheDocument()
    expect(renameTeam).toHaveBeenCalledWith('hackathon-id', 'team-1', { name: 'Drużyna Gamma' })
    expect(screen.getByText('Drużyna Gamma')).toBeInTheDocument()
  })

  it('deletes a team only after confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    vi.mocked(listTeams).mockResolvedValue(teamList)
    vi.mocked(getManagedRegistrations).mockResolvedValue([])
    vi.mocked(deleteTeam).mockResolvedValue(undefined)
    render(<TeamManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Drużyna Alfa')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Usuń drużynę' }))
    expect(deleteTeam).not.toHaveBeenCalled()
    expect(confirmSpy).toHaveBeenCalledWith('Czy na pewno usunąć tę drużynę?')

    confirmSpy.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'Usuń drużynę' }))
    expect(await screen.findByText('Drużyna usunięta.')).toBeInTheDocument()
    expect(deleteTeam).toHaveBeenCalledWith('hackathon-id', 'team-1')
    expect(screen.getByText('Brak drużyn.')).toBeInTheDocument()
  })

  it('detaches a member after confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
    vi.mocked(listTeams).mockResolvedValue(teamList)
    vi.mocked(getManagedRegistrations).mockResolvedValue([])
    vi.mocked(removeTeamMember).mockResolvedValue(undefined)
    render(<TeamManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Drużyna Alfa')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Wypisz z drużyny' }))

    expect(await screen.findByText('Uczestnik został wypisany.')).toBeInTheDocument()
    expect(confirmSpy).toHaveBeenCalledWith('Czy na pewno wypisać tego uczestnika z drużyny?')
    expect(removeTeamMember).toHaveBeenCalledWith('hackathon-id', 'team-1', 'registration-1')
    expect(screen.getByText('Członkowie: 0')).toBeInTheDocument()
  })
})
