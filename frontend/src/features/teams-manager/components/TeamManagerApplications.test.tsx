import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  decideTeamApplication,
  listTeamApplications,
  listTeams,
  setTeamRecruiting,
} from '../api/teamManagerApi'
import { getTeamBoard } from '../../teams-board/api/teamBoardApi'
import { getManagedRegistrations } from '../../registration/managementApi'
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
  getManagedRegistrations: vi.fn().mockResolvedValue([]),
}))

const team: TeamDetail = {
  public_id: 'team-1',
  name: 'Drużyna Alfa',
  join_code: 'ALFA123',
  participants: [],
}

const teamList: TeamList = {
  items: [team],
  total: 1,
  limit: 100,
  offset: 0,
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

const acceptedApplication = { ...application, status: 'accepted' }

describe('TeamManagerPanel applications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(getTeamBoard).mockResolvedValue({ items: [] })
    vi.mocked(listTeamApplications).mockResolvedValue({ items: [] })
    vi.mocked(getManagedRegistrations).mockResolvedValue([])
  })

  it('toggles recruiting with PATCH and updates the switch', async () => {
    vi.mocked(listTeams).mockResolvedValue(teamList)
    vi.mocked(getTeamBoard).mockResolvedValue({ items: [] })
    render(<TeamManagerPanel hackathonPublicId="hackathon-id" />)

    const recruitingSwitch = await screen.findByRole('switch', { name: 'Rekrutuje' })
    expect(recruitingSwitch).toHaveAttribute('aria-checked', 'false')

    fireEvent.click(recruitingSwitch)
    await waitFor(() =>
      expect(setTeamRecruiting).toHaveBeenCalledWith('hackathon-id', 'team-1', true),
    )
    expect(screen.getByRole('switch', { name: 'Rekrutuje' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  it('lists applications in a dialog and accepting calls PATCH with accept', async () => {
    vi.mocked(listTeams).mockResolvedValue(teamList)
    vi.mocked(getTeamBoard).mockResolvedValue({ items: [] })
    vi.mocked(listTeamApplications).mockResolvedValue({ items: [application] })
    vi.mocked(decideTeamApplication).mockResolvedValue(acceptedApplication)
    render(<TeamManagerPanel hackathonPublicId="hackathon-id" />)

    const applicationsButton = await screen.findByRole('button', {
      name: /Podania \(\d+\)/,
    })
    fireEvent.click(applicationsButton)

    expect(await screen.findByText('Jan Kowalski')).toBeInTheDocument()
    expect(screen.getByText('jan@example.com')).toBeInTheDocument()
    expect(screen.getByText('Chcę dołączyć')).toBeInTheDocument()
    expect(listTeamApplications).toHaveBeenCalledWith('hackathon-id', 'team-1')

    fireEvent.click(screen.getByRole('button', { name: 'Akceptuj' }))

    await waitFor(() =>
      expect(decideTeamApplication).toHaveBeenCalledWith(
        'hackathon-id',
        'team-1',
        'application-1',
        'accept',
      ),
    )
    expect(await screen.findByText('Podanie zostało zaakceptowane.')).toBeInTheDocument()
    expect(screen.getByText('accepted')).toBeInTheDocument()
    await waitFor(() => expect(listTeams).toHaveBeenCalledTimes(2))
  })

  it('declines an application with PATCH decline', async () => {
    vi.mocked(listTeams).mockResolvedValue(teamList)
    vi.mocked(getTeamBoard).mockResolvedValue({ items: [] })
    vi.mocked(listTeamApplications).mockResolvedValue({ items: [application] })
    vi.mocked(decideTeamApplication).mockResolvedValue({
      ...application,
      status: 'declined',
    })
    render(<TeamManagerPanel hackathonPublicId="hackathon-id" />)

    fireEvent.click(
      await screen.findByRole('button', { name: /Podania \(\d+\)/ }),
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Odrzuć' }))

    await waitFor(() =>
      expect(decideTeamApplication).toHaveBeenCalledWith(
        'hackathon-id',
        'team-1',
        'application-1',
        'decline',
      ),
    )
    expect(await screen.findByText('Podanie zostało odrzucone.')).toBeInTheDocument()
  })
})
