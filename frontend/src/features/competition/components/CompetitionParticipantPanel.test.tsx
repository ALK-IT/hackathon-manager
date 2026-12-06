import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getOwnEntry, listCategories, upsertEntry } from '../api/competitionApi'
import { ApiError } from '../../../lib/api/client'
import type { CompetitionCategory, CompetitionEntry } from '../types'
import { CompetitionParticipantPanel } from './CompetitionParticipantPanel'

vi.mock('../api/competitionApi', () => ({
  getOwnEntry: vi.fn(),
  listCategories: vi.fn(),
  upsertEntry: vi.fn(),
}))

const category: CompetitionCategory = {
  public_id: 'category-1',
  name: 'Najlepszy bot',
  description: 'Kategoria na najlepszy bot.',
  criteria: [{ name: 'Pomysł', description: null, max_points: 10 }],
  visible_from: '2020-01-01T00:00:00Z',
  submission_deadline: '2099-01-01T00:00:00Z',
  results_visible: false,
  voting_enabled: false,
  voting_deadline: null,
  created_at: '2020-01-01T09:00:00Z',
  updated_at: '2020-01-01T09:00:00Z',
}

const entry: CompetitionEntry = {
  public_id: 'entry-1',
  github_url: 'https://github.com/team/repo',
  team: { public_id: 'team-1', name: 'Drużyna Alfa' },
  submitted_by: { public_id: 'user-1', name: 'Anna Kowalska' },
  evaluation: null,
  created_at: '2020-05-01T10:00:00Z',
  updated_at: '2020-05-01T10:00:00Z',
}

describe('CompetitionParticipantPanel', () => {
  beforeEach(() => vi.resetAllMocks())

  it('shows visible categories and submits an entry', async () => {
    vi.mocked(listCategories).mockResolvedValue([category])
    vi.mocked(getOwnEntry).mockRejectedValue(
      new ApiError(404, { error_code: 'COMPETITION_CATEGORY_NOT_FOUND' }),
    )
    vi.mocked(upsertEntry).mockResolvedValue(entry)
    render(<CompetitionParticipantPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Najlepszy bot')).toBeInTheDocument()
    expect(screen.getByText('Kategoria na najlepszy bot.')).toBeInTheDocument()
    expect(screen.getByText('Pomysł — 10 Maks. pkt')).toBeInTheDocument()
    expect(await screen.findByText('Wasza drużyna nie wysłała jeszcze zgłoszenia.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Link do repozytorium na GitHubie'), {
      target: { value: 'https://github.com/team/repo' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Wyślij zgłoszenie' }))

    expect(await screen.findByText('Zgłoszenie zostało zapisane.')).toBeInTheDocument()
    expect(upsertEntry).toHaveBeenCalledWith('hackathon-id', 'category-1', {
      github_url: 'https://github.com/team/repo',
    })
    expect(screen.getByText('https://github.com/team/repo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Zaktualizuj zgłoszenie' })).toBeInTheDocument()
  })

  it('shows the deadline passed error when submitting too late', async () => {
    vi.mocked(listCategories).mockResolvedValue([category])
    vi.mocked(getOwnEntry).mockRejectedValue(
      new ApiError(404, { error_code: 'COMPETITION_CATEGORY_NOT_FOUND' }),
    )
    vi.mocked(upsertEntry).mockRejectedValue(
      new ApiError(409, { error_code: 'SUBMISSION_DEADLINE_PASSED' }),
    )
    render(<CompetitionParticipantPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Najlepszy bot')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Link do repozytorium na GitHubie'), {
      target: { value: 'https://github.com/team/repo' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Wyślij zgłoszenie' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Termin zgłoszeń minął.')
  })

  it('disables the form after the submission deadline', async () => {
    vi.mocked(listCategories).mockResolvedValue([
      { ...category, submission_deadline: '2020-01-01T00:00:00Z' },
    ])
    vi.mocked(getOwnEntry).mockRejectedValue(
      new ApiError(404, { error_code: 'COMPETITION_CATEGORY_NOT_FOUND' }),
    )
    render(<CompetitionParticipantPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Najlepszy bot')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Termin zgłoszeń minął.')
    expect(screen.getByLabelText('Link do repozytorium na GitHubie')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Wyślij zgłoszenie' })).toBeDisabled()
  })

  it('shows the evaluation after the deadline when it is present', async () => {
    const evaluatedEntry: CompetitionEntry = {
      ...entry,
      evaluation: {
        score: 15,
        criterion_scores: [{ criterion_index: 0, points: 15 }],
        feedback: 'Świetny pomysł.',
        evaluated_by: { public_id: 'user-2', name: 'Organizator' },
        evaluated_at: '2020-02-01T10:00:00Z',
      },
    }
    vi.mocked(listCategories).mockResolvedValue([
      { ...category, submission_deadline: '2020-01-01T00:00:00Z' },
    ])
    vi.mocked(getOwnEntry).mockResolvedValue(evaluatedEntry)
    render(<CompetitionParticipantPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Wasza ocena')).toBeInTheDocument()
    expect(screen.getByText('Punkty: 15')).toBeInTheDocument()
    expect(screen.getByText('Świetny pomysł.')).toBeInTheDocument()
  })

  it('shows the evaluation locked hint after the deadline without an evaluation', async () => {
    vi.mocked(listCategories).mockResolvedValue([
      { ...category, submission_deadline: '2020-01-01T00:00:00Z' },
    ])
    vi.mocked(getOwnEntry).mockResolvedValue(entry)
    render(<CompetitionParticipantPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Wasze zgłoszenie')).toBeInTheDocument()
    expect(await screen.findByText('Oceny są możliwe po terminie zgłoszeń.')).toBeInTheDocument()
  })
})
