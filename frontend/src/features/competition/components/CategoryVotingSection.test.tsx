import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../lib/api/client'
import { castVote, getOwnVote, listEntries, retractVote } from '../api/competitionApi'
import type { CompetitionCategory, CompetitionEntry } from '../types'
import { CategoryVotingSection } from './CategoryVotingSection'

vi.mock('../api/competitionApi', () => ({
  castVote: vi.fn(),
  getOwnVote: vi.fn(),
  listEntries: vi.fn(),
  retractVote: vi.fn(),
}))

const category: CompetitionCategory = {
  public_id: 'category-1',
  name: 'Najlepszy bot',
  description: null,
  criteria: [],
  visible_from: '2020-01-01T00:00:00Z',
  submission_deadline: '2099-01-01T00:00:00Z',
  results_visible: false,
  voting_enabled: true,
  voting_deadline: '2099-06-01T00:00:00Z',
  created_at: '2020-01-01T09:00:00Z',
  updated_at: '2020-01-01T09:00:00Z',
}

const ownEntry: CompetitionEntry = {
  public_id: 'entry-1',
  github_url: 'https://github.com/my-team/repo',
  team: { public_id: 'team-1', name: 'Moja drużyna' },
  submitted_by: null,
  evaluation: null,
  created_at: '2020-05-01T10:00:00Z',
  updated_at: '2020-05-01T10:00:00Z',
}

const otherEntry: CompetitionEntry = {
  ...ownEntry,
  public_id: 'entry-2',
  github_url: 'https://github.com/other-team/repo',
  team: { public_id: 'team-2', name: 'Inna drużyna' },
}

const vote = { public_id: 'vote-1', category_id: 'category-1', entry_id: 'entry-2' }

describe('CategoryVotingSection', () => {
  beforeEach(() => vi.resetAllMocks())

  it('casts a vote and shows the current vote', async () => {
    vi.mocked(listEntries).mockResolvedValue({
      items: [ownEntry, otherEntry],
      total: 2,
    })
    vi.mocked(getOwnVote).mockRejectedValue(
      new ApiError(404, { error_code: 'VOTE_NOT_FOUND' }),
    )
    vi.mocked(castVote).mockResolvedValue(vote)
    render(<CategoryVotingSection hackathonPublicId="hackathon-id" category={category} />)

    expect(await screen.findByText('Głosowanie')).toBeInTheDocument()
    expect(screen.getByText('Nie oddałeś jeszcze głosu.')).toBeInTheDocument()

    const voteButtons = screen.getAllByRole('button', { name: 'Zagłosuj' })
    fireEvent.click(voteButtons[1])
    await waitFor(() =>
      expect(castVote).toHaveBeenCalledWith('hackathon-id', 'category-1', {
        entry_public_id: 'entry-2',
      }),
    )

    expect(await screen.findByText('Twój głos:', { exact: false })).toBeInTheDocument()
    expect(screen.getByText('Głos został oddany.')).toBeInTheDocument()
  })

  it('shows the own-vote badge and retracts the vote', async () => {
    vi.mocked(listEntries).mockResolvedValue({
      items: [ownEntry, otherEntry],
      total: 2,
    })
    vi.mocked(getOwnVote).mockResolvedValue(vote)
    vi.mocked(retractVote).mockResolvedValue(undefined)
    render(<CategoryVotingSection hackathonPublicId="hackathon-id" category={category} />)

    expect(await screen.findByText('Twój głos:', { exact: false })).toBeInTheDocument()
    expect(screen.getAllByText('Inna drużyna').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Wycofaj głos' }))
    await waitFor(() =>
      expect(retractVote).toHaveBeenCalledWith('hackathon-id', 'category-1'),
    )
  })

  it('shows an error when voting for own team is rejected', async () => {
    vi.mocked(listEntries).mockResolvedValue({ items: [ownEntry], total: 1 })
    vi.mocked(getOwnVote).mockRejectedValue(
      new ApiError(404, { error_code: 'VOTE_NOT_FOUND' }),
    )
    vi.mocked(castVote).mockRejectedValue(
      new ApiError(409, { error_code: 'CANNOT_VOTE_FOR_OWN_TEAM' }),
    )
    render(<CategoryVotingSection hackathonPublicId="hackathon-id" category={category} />)

    expect(await screen.findByText('Moja drużyna')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Zagłosuj' }))

    expect(
      await screen.findByText('Nie możesz głosować na własną drużynę.'),
    ).toBeInTheDocument()
  })
})
