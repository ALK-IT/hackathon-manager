import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listCategories } from '../../competition/api/competitionApi'
import {
  assignCategory,
  createJuror,
  deleteJuror,
  listJurors,
  unassignCategory,
} from '../api/juryApi'
import type { CompetitionCategory } from '../../competition/types'
import { JuryManagerPanel } from './JuryManagerPanel'

vi.mock('../api/juryApi', () => ({
  assignCategory: vi.fn(),
  createJuror: vi.fn(),
  deleteJuror: vi.fn(),
  listJurors: vi.fn(),
  unassignCategory: vi.fn(),
  listMyCategories: vi.fn(),
}))
vi.mock('../../competition/api/competitionApi', () => ({
  listCategories: vi.fn(),
}))

const category: CompetitionCategory = {
  public_id: 'category-1',
  name: 'Najlepszy bot',
  description: null,
  criteria: [],
  visible_from: '2020-01-01T00:00:00Z',
  submission_deadline: '2099-01-01T00:00:00Z',
  results_visible: false,
  voting_enabled: false,
  voting_deadline: null,
  created_at: '2020-01-01T09:00:00Z',
  updated_at: '2020-01-01T09:00:00Z',
}

const juror = {
  public_id: 'juror-1',
  user: { public_id: 'user-1', name: 'Anna Kowalska', email: 'anna@example.com' },
  categories: [{ public_id: 'category-1', name: 'Najlepszy bot' }],
}

describe('JuryManagerPanel', () => {
  beforeEach(() => vi.resetAllMocks())

  it('renders jurors and adding a juror posts and refreshes the list', async () => {
    vi.mocked(listJurors).mockResolvedValue({ items: [] })
    vi.mocked(listCategories).mockResolvedValue([category])
    vi.mocked(createJuror).mockResolvedValue(juror)
    render(<JuryManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Brak jurorów. Dodaj pierwszego jurora.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Dodaj jurora' }))
    fireEvent.change(screen.getByLabelText('Adres e-mail jurora'), {
      target: { value: 'anna@example.com' },
    })

    vi.mocked(listJurors).mockResolvedValue({ items: [juror] })
    fireEvent.click(
      screen
        .getByRole('dialog', { name: 'Dodaj jurora' })
        .querySelectorAll('button')[1],
    )

    expect(createJuror).toHaveBeenCalledWith('hackathon-id', { email: 'anna@example.com' })
    expect(await screen.findByText('anna@example.com')).toBeInTheDocument()
    expect(screen.getByText('Anna Kowalska')).toBeInTheDocument()
    expect(screen.getByText('Najlepszy bot')).toBeInTheDocument()
    await waitFor(() => expect(listJurors).toHaveBeenCalledTimes(2))
  })

  it('assigns a category via the select', async () => {
    vi.mocked(listJurors).mockResolvedValue({
      items: [{ ...juror, categories: [] }],
    })
    vi.mocked(listCategories).mockResolvedValue([category])
    vi.mocked(assignCategory).mockResolvedValue(undefined)
    render(<JuryManagerPanel hackathonPublicId="hackathon-id" />)

    await screen.findByText('anna@example.com')

    fireEvent.change(screen.getByLabelText('Przypisz kategorię'), {
      target: { value: 'category-1' },
    })
    expect(assignCategory).toHaveBeenCalledWith('hackathon-id', 'juror-1', {
      category_public_id: 'category-1',
    })
  })

  it('unassigns a category from the badge', async () => {
    vi.mocked(listJurors).mockResolvedValue({ items: [juror] })
    vi.mocked(listCategories).mockResolvedValue([category])
    vi.mocked(unassignCategory).mockResolvedValue(undefined)
    render(<JuryManagerPanel hackathonPublicId="hackathon-id" />)

    await screen.findByText('anna@example.com')

    fireEvent.click(screen.getByRole('button', { name: 'Odepnij kategorię: Najlepszy bot' }))
    await waitFor(() =>
      expect(unassignCategory).toHaveBeenCalledWith('hackathon-id', 'juror-1', 'category-1'),
    )
  })

  it('removes a juror after confirmation', async () => {
    vi.mocked(listJurors).mockResolvedValue({ items: [juror] })
    vi.mocked(listCategories).mockResolvedValue([category])
    vi.mocked(deleteJuror).mockResolvedValue(undefined)
    render(<JuryManagerPanel hackathonPublicId="hackathon-id" />)

    await screen.findByText('anna@example.com')

    fireEvent.click(screen.getByRole('button', { name: 'Usuń jurora' }))
    fireEvent.click(
      screen
        .getAllByRole('button', { name: 'Usuń jurora' })
        .find((button) => button.closest('[role="dialog"]'))!,
    )

    await waitFor(() =>
      expect(deleteJuror).toHaveBeenCalledWith('hackathon-id', 'juror-1'),
    )
  })
})
