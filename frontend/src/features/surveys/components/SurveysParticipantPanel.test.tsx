import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listMySurveys, submitSurveyResponse } from '../api/surveysApi'
import { SurveysParticipantPanel } from './SurveysParticipantPanel'

vi.mock('../api/surveysApi', () => ({
  listMySurveys: vi.fn(),
  submitSurveyResponse: vi.fn(),
}))

const openSurvey = {
  public_id: 'survey-1',
  title: 'Ankieta podsumowująca',
  description: 'Podziel się opinią',
  questions: [
    { question: 'Jak oceniasz event?', type: 'scale_1_5' as const, required: true },
    { question: 'Co możemy poprawić?', type: 'text' as const, required: true },
  ],
  is_open: true,
  responses_count: 0,
  answered: false,
  created_at: '2026-12-01T10:00:00Z',
}

describe('SurveysParticipantPanel', () => {
  beforeEach(() => vi.resetAllMocks())

  it('submits answers and marks the survey as filled in', async () => {
    vi.mocked(listMySurveys).mockResolvedValue({ items: [openSurvey] })
    vi.mocked(submitSurveyResponse).mockResolvedValue(undefined)

    render(<SurveysParticipantPanel />)

    expect(await screen.findByText('Ankieta podsumowująca')).toBeInTheDocument()
    expect(screen.getByText('Jak oceniasz event?')).toBeInTheDocument()
    expect(screen.getByText('Co możemy poprawić?')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Jak oceniasz event? (5)' }))
    fireEvent.change(screen.getByLabelText('Co możemy poprawić?'), {
      target: { value: 'Więcej czasu na hacking' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Wyślij' }))

    await waitFor(() =>
      expect(submitSurveyResponse).toHaveBeenCalledWith('survey-1', {
        answers: [
          { answer: 5 },
          { answer: 'Więcej czasu na hacking' },
        ],
      }),
    )
    expect(await screen.findByText('Wypełniona')).toBeInTheDocument()
    expect(
      screen.getByText('Dziękujemy za wypełnienie ankiety.'),
    ).toBeInTheDocument()
  })

  it('validates required questions before submitting', async () => {
    vi.mocked(listMySurveys).mockResolvedValue({ items: [openSurvey] })

    render(<SurveysParticipantPanel />)

    expect(await screen.findByText('Ankieta podsumowująca')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Wyślij' }))

    expect(await screen.findAllByText('To pytanie jest wymagane.')).toHaveLength(2)
    expect(submitSurveyResponse).not.toHaveBeenCalled()
  })

  it('shows the filled-in badge for answered surveys', async () => {
    vi.mocked(listMySurveys).mockResolvedValue({
      items: [{ ...openSurvey, answered: true }],
    })

    render(<SurveysParticipantPanel />)

    expect(await screen.findByText('Wypełniona')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Wyślij' })).not.toBeInTheDocument()
  })
})
