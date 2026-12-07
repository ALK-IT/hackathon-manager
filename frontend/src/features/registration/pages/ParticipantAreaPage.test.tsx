import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getParticipantArea } from '../api/registrationApi'
import { ParticipantAreaPage } from './ParticipantAreaPage'

vi.mock('../api/registrationApi', () => ({
  getParticipantArea: vi.fn(),
  saveTaskSubmission: vi.fn(),
}))
vi.mock('../../articles/api/articlesApi', () => ({
  listArticles: vi.fn().mockResolvedValue([]),
}))
vi.mock('../../resources/components/HackathonResourcesPanel', () => ({
  HackathonResourcesPanel: ({ hackathonPublicId }: { hackathonPublicId: string }) => (
    <div>Panel zasobów: {hackathonPublicId}</div>
  ),
}))
vi.mock('../../evaluations/components/Leaderboard', () => ({
  Leaderboard: () => <div>Ranking drużyn dla uczestnika</div>,
}))

function renderPage(query = '') {
  return render(
    <MemoryRouter initialEntries={[`/hackathons/hackathon-id/participant-area${query}`]}>
      <Routes>
        <Route
          path="/hackathons/:hackathonPublicId/participant-area"
          element={<ParticipantAreaPage />}
        />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ParticipantAreaPage', () => {
  beforeEach(() => vi.mocked(getParticipantArea).mockReset())

  it('displays the team and its accepted members', async () => {
    vi.mocked(getParticipantArea).mockResolvedValue({
      public_id: 'hackathon-id',
      name: 'Hackathon AI',
      description: 'Zbuduj użyteczne rozwiązanie.',
      start_date: '2026-09-03T08:00:00Z',
      end_date: '2099-09-05T18:00:00Z',
      tasks: [],
      team: {
        public_id: 'team-id',
        name: 'Byte Buccaneers',
        members: [
          { public_id: 'user-1', name: 'Jan Kowalski' },
          { public_id: 'user-2', name: 'Anna Nowak' },
        ],
      },
    })

    renderPage()

    expect(await screen.findByRole('heading', { name: 'Hackathon AI' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Drużyna: Byte Buccaneers' })).toBeInTheDocument()
    expect(screen.getByText('Jan Kowalski')).toBeInTheDocument()
    expect(screen.getByText('Anna Nowak')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Skanuj kod QR' }),
    ).toBeInTheDocument()
  })

  it('displays an accepted participant without a team', async () => {
    vi.mocked(getParticipantArea).mockResolvedValue({
      public_id: 'hackathon-id',
      name: 'Hackathon AI',
      description: 'Zbuduj użyteczne rozwiązanie.',
      start_date: '2026-09-03T08:00:00Z',
      end_date: '2099-09-05T18:00:00Z',
      tasks: [],
      team: null,
    })

    renderPage()

    expect(await screen.findByText('Nie należysz do żadnej drużyny.')).toBeInTheDocument()
  })

  it('does not display the scanner outside the hackathon dates', async () => {
    vi.mocked(getParticipantArea).mockResolvedValue({
      public_id: 'hackathon-id',
      name: 'Zakończony Hackathon',
      description: 'Opis',
      start_date: '2000-09-03T08:00:00Z',
      end_date: '2000-09-05T18:00:00Z',
      tasks: [],
      team: null,
    })

    renderPage()

    expect(
      await screen.findByRole('heading', { name: 'Zakończony Hackathon' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Skanuj kod QR' }),
    ).not.toBeInTheDocument()
  })

  it('opens resources assigned to the current hackathon in a separate tab', async () => {
    vi.mocked(getParticipantArea).mockResolvedValue({
      public_id: 'hackathon-id',
      name: 'Hackathon AI',
      description: 'Zbuduj użyteczne rozwiązanie.',
      start_date: '2026-09-03T08:00:00Z',
      end_date: '2099-09-05T18:00:00Z',
      tasks: [],
      team: null,
    })
    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: 'Moje zasoby' }))

    expect(screen.getByText('Panel zasobów: hackathon-id')).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Hackathon AI' }),
    ).not.toBeInTheDocument()
  })

  it('opens and refreshes results only after the event has ended', async () => {
    vi.mocked(getParticipantArea).mockResolvedValue({
      public_id: 'hackathon-id', name: 'Zakończony', description: '',
      start_date: '2000-01-01T00:00:00Z', end_date: '2000-01-02T00:00:00Z',
      team: null, tasks: [], leaderboard_visible_to_participants: true,
    })
    renderPage('?view=results')
    expect(await screen.findByRole('heading', { name: 'Wyniki drużyny' })).toBeInTheDocument()
    expect(screen.getByText('Ranking drużyn dla uczestnika')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Odśwież wyniki' }))
    await screen.findByRole('heading', { name: 'Wyniki drużyny' })
    expect(getParticipantArea).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('button', { name: 'Skanuj kod QR' })).not.toBeInTheDocument()
  })

  it('does not show results before the end even with a manual URL', async () => {
    vi.mocked(getParticipantArea).mockResolvedValue({
      public_id: 'hackathon-id', name: 'Trwający', description: '',
      start_date: new Date(Date.now() - 60000).toISOString(), end_date: new Date(Date.now() + 60000).toISOString(),
      team: null, tasks: [],
    })
    renderPage('?view=results')
    await screen.findByRole('heading', { name: 'Trwający' })
    expect(screen.queryByRole('heading', { name: 'Wyniki drużyny' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Zobacz wyniki' })).not.toBeInTheDocument()
  })
})
