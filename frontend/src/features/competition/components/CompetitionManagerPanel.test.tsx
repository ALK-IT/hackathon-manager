import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createCategory,
  deleteCategory,
  evaluateEntry,
  getCategoryLeaderboard,
  listCategories,
  listEntries,
} from '../api/competitionApi'
import { ApiError } from '../../../lib/api/client'
import type { CompetitionCategory, CompetitionEntry } from '../types'
import { CompetitionManagerPanel } from './CompetitionManagerPanel'

vi.mock('../api/competitionApi', () => ({
  createCategory: vi.fn(),
  deleteCategory: vi.fn(),
  evaluateEntry: vi.fn(),
  getCategoryLeaderboard: vi.fn(),
  listCategories: vi.fn(),
  listEntries: vi.fn(),
  updateCategory: vi.fn(),
}))

const category: CompetitionCategory = {
  public_id: 'category-1',
  name: 'Najlepszy bot',
  description: 'Kategoria na najlepszy bot.',
  criteria: [
    { name: 'Pomysł', description: null, max_points: 10 },
    { name: 'Wykonanie', description: 'Jakość kodu', max_points: 20 },
  ],
  visible_from: '2030-01-01T00:00:00Z',
  submission_deadline: '2020-06-01T12:00:00Z',
  results_visible: false,
  voting_enabled: false,
  voting_deadline: null,
  created_at: '2030-01-01T09:00:00Z',
  updated_at: '2030-01-01T09:00:00Z',
}

const entry: CompetitionEntry = {
  public_id: 'entry-1',
  github_url: 'https://github.com/team/repo',
  team: { public_id: 'team-1', name: 'Drużyna Alfa' },
  submitted_by: { public_id: 'user-1', name: 'Anna Kowalska' },
  evaluation: null,
  created_at: '2030-05-01T10:00:00Z',
  updated_at: '2030-05-01T10:00:00Z',
}

describe('CompetitionManagerPanel', () => {
  beforeEach(() => vi.resetAllMocks())

  it('loads categories with criteria and entries', async () => {
    vi.mocked(listCategories).mockResolvedValue([category])
    vi.mocked(listEntries).mockResolvedValue({ items: [entry], total: 1 })
    render(<CompetitionManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Najlepszy bot')).toBeInTheDocument()
    expect(screen.getByText('Kryteria: 2')).toBeInTheDocument()
    expect(screen.getByText(/Termin zgłoszeń:/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Kryteria' }))
    expect(screen.getByText('Pomysł — 10 Maks. pkt')).toBeInTheDocument()
    expect(screen.getByText('Wykonanie — 20 Maks. pkt')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Pokaż zgłoszenia' }))
    expect(await screen.findByText('Drużyna Alfa')).toBeInTheDocument()
    expect(screen.getByText('https://github.com/team/repo')).toBeInTheDocument()
    expect(screen.getByText('Anna Kowalska')).toBeInTheDocument()
    expect(listEntries).toHaveBeenCalledWith('hackathon-id', 'category-1')
  })

  it('creates a category through the form', async () => {
    const createdCategory: CompetitionCategory = {
      ...category,
      public_id: 'category-2',
      name: 'Nowa kategoria',
      submission_deadline: '2030-05-05T12:00:00.000Z',
    }
    vi.mocked(listCategories).mockResolvedValue([])
    vi.mocked(createCategory).mockResolvedValue(createdCategory)
    render(<CompetitionManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Brak kategorii konkursowych.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Nazwa kategorii'), {
      target: { value: 'Nowa kategoria' },
    })
    fireEvent.change(screen.getByLabelText('Termin zgłoszeń'), {
      target: { value: '2030-05-05T12:00' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Dodaj kryterium' }))
    fireEvent.change(screen.getByLabelText('Nazwa kryterium'), {
      target: { value: 'Pomysł' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Dodaj kategorię' }))

    expect(await screen.findByText('Kategoria została dodana.')).toBeInTheDocument()
    expect(createCategory).toHaveBeenCalledWith('hackathon-id', {
      name: 'Nowa kategoria',
      description: undefined,
      submission_deadline: new Date('2030-05-05T12:00').toISOString(),
      criteria: [{ name: 'Pomysł', description: '', max_points: 10 }],
    })
    expect(screen.getByText('Nowa kategoria')).toBeInTheDocument()
  })

  it('shows a duplicate name error from the backend', async () => {
    vi.mocked(listCategories).mockResolvedValue([])
    vi.mocked(createCategory).mockRejectedValue(
      new ApiError(409, { error_code: 'COMPETITION_CATEGORY_NAME_TAKEN' }),
    )
    render(<CompetitionManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Brak kategorii konkursowych.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Nazwa kategorii'), {
      target: { value: 'Najlepszy bot' },
    })
    fireEvent.change(screen.getByLabelText('Termin zgłoszeń'), {
      target: { value: '2030-05-05T12:00' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Dodaj kategorię' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Kategoria o tej nazwie już istnieje.',
    )
  })

  it('deletes a category only after confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    vi.mocked(listCategories).mockResolvedValue([category])
    vi.mocked(deleteCategory).mockResolvedValue(undefined)
    render(<CompetitionManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Najlepszy bot')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Usuń' }))
    expect(deleteCategory).not.toHaveBeenCalled()
    expect(confirmSpy).toHaveBeenCalledWith('Czy na pewno usunąć tę kategorię?')

    confirmSpy.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'Usuń' }))
    await screen.findByText('Brak kategorii konkursowych.')
    expect(deleteCategory).toHaveBeenCalledWith('hackathon-id', 'category-1')
  })

  it('shows a load error and allows retry', async () => {
    vi.mocked(listCategories).mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce([category])
    render(<CompetitionManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nie udało się pobrać kategorii konkursowych. Spróbuj ponownie.',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }))
    expect(await screen.findByText('Najlepszy bot')).toBeInTheDocument()
    expect(listCategories).toHaveBeenCalledTimes(2)
  })

  it('saves an evaluation for an entry', async () => {
    vi.mocked(listCategories).mockResolvedValue([category])
    vi.mocked(listEntries).mockResolvedValue({ items: [entry], total: 1 })
    vi.mocked(evaluateEntry).mockResolvedValue({
      score: 15,
      criterion_scores: [
        { criterion_index: 0, points: 5 },
        { criterion_index: 1, points: 10 },
      ],
      feedback: 'Dobra robota',
      evaluated_by: { public_id: 'user-2', name: 'Organizator' },
      evaluated_at: '2030-06-02T10:00:00Z',
    })
    render(<CompetitionManagerPanel hackathonPublicId="hackathon-id" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Pokaż zgłoszenia' }))
    expect(await screen.findByText('Drużyna Alfa')).toBeInTheDocument()
    expect(screen.getByText('Ocena')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Pomysł (Maks. pkt: 10)'), {
      target: { value: '5' },
    })
    fireEvent.change(screen.getByLabelText('Wykonanie (Maks. pkt: 20)'), {
      target: { value: '10' },
    })
    fireEvent.change(screen.getByLabelText('Komentarz'), {
      target: { value: 'Dobra robota' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz ocenę' }))

    expect(await screen.findByText('Ocena została zapisana.')).toBeInTheDocument()
    expect(evaluateEntry).toHaveBeenCalledWith('hackathon-id', 'category-1', 'entry-1', {
      criterion_scores: [
        { criterion_index: 0, points: 5 },
        { criterion_index: 1, points: 10 },
      ],
      feedback: 'Dobra robota',
    })
    expect(screen.getByText('Punkty: 15')).toBeInTheDocument()
  })

  it('shows the evaluation locked error before the deadline', async () => {
    vi.mocked(listCategories).mockResolvedValue([
      { ...category, submission_deadline: '2099-06-01T12:00:00Z' },
    ])
    vi.mocked(listEntries).mockResolvedValue({ items: [entry], total: 1 })
    vi.mocked(evaluateEntry).mockRejectedValue(
      new ApiError(409, { error_code: 'SUBMISSION_NOT_CLOSED' }),
    )
    render(<CompetitionManagerPanel hackathonPublicId="hackathon-id" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Pokaż zgłoszenia' }))
    expect(await screen.findByText('Drużyna Alfa')).toBeInTheDocument()
    expect(
      screen.getByText('Oceny są możliwe po terminie zgłoszeń.'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Zapisz ocenę' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Oceny są możliwe po terminie zgłoszeń.',
    )
  })

  it('shows the category leaderboard', async () => {
    vi.mocked(listCategories).mockResolvedValue([{ ...category, results_visible: true }])
    vi.mocked(getCategoryLeaderboard).mockResolvedValue({
      items: [
        { rank: 1, team_public_id: 'team-1', team_name: 'Drużyna Alfa', total_score: 30 },
        { rank: 2, team_public_id: 'team-2', team_name: 'Drużyna Beta', total_score: 20 },
      ],
    })
    render(<CompetitionManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Najlepszy bot')).toBeInTheDocument()
    expect(screen.getAllByText('Wyniki widoczne dla uczestników').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Pokaż ranking' }))
    expect(await screen.findByText('Ranking')).toBeInTheDocument()
    expect(screen.getByText('Drużyna Alfa')).toBeInTheDocument()
    expect(screen.getByText('Drużyna Beta')).toBeInTheDocument()
    expect(screen.getByText('30')).toBeInTheDocument()
    expect(getCategoryLeaderboard).toHaveBeenCalledWith('hackathon-id', 'category-1')
  })
})
