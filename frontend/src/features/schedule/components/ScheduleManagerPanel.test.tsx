import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createScheduleItem,
  deleteScheduleItem,
  getSchedule,
} from '../api/scheduleApi'
import { ApiError } from '../../../lib/api/client'
import type { ScheduleItem } from '../types'
import { ScheduleManagerPanel } from './ScheduleManagerPanel'

vi.mock('../api/scheduleApi', () => ({
  createScheduleItem: vi.fn(),
  deleteScheduleItem: vi.fn(),
  getSchedule: vi.fn(),
  updateScheduleItem: vi.fn(),
}))

const scheduleItem: ScheduleItem = {
  public_id: 'item-1',
  title: 'Otwarcie',
  description: null,
  starts_at: '2030-06-01T09:00:00Z',
  ends_at: '2030-06-01T10:00:00Z',
  location: null,
  kind: 'talk',
  created_at: '2030-05-01T10:00:00Z',
  updated_at: '2030-05-01T10:00:00Z',
}

describe('ScheduleManagerPanel', () => {
  beforeEach(() => vi.resetAllMocks())

  it('creates an agenda item through the form', async () => {
    vi.mocked(getSchedule).mockResolvedValue([])
    vi.mocked(createScheduleItem).mockResolvedValue({
      ...scheduleItem,
      public_id: 'item-2',
      title: 'Prelekcja otwierająca',
      starts_at: '2030-06-01T11:00:00.000Z',
      ends_at: '2030-06-01T12:00:00.000Z',
      kind: 'talk',
    })
    render(<ScheduleManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Brak punktów programu.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Tytuł'), {
      target: { value: 'Prelekcja otwierająca' },
    })
    fireEvent.change(screen.getByLabelText('Początek'), {
      target: { value: '2030-06-01T11:00' },
    })
    fireEvent.change(screen.getByLabelText('Koniec'), {
      target: { value: '2030-06-01T12:00' },
    })
    fireEvent.change(screen.getByLabelText('Rodzaj'), {
      target: { value: 'workshop' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz' }))

    expect(await screen.findByText('Punkt programu został dodany.')).toBeInTheDocument()
    expect(createScheduleItem).toHaveBeenCalledWith('hackathon-id', {
      title: 'Prelekcja otwierająca',
      description: undefined,
      starts_at: new Date('2030-06-01T11:00').toISOString(),
      ends_at: new Date('2030-06-01T12:00').toISOString(),
      location: undefined,
      kind: 'workshop',
    })
    expect(screen.getAllByText('Prelekcja otwierająca').length).toBe(2)
  })

  it('shows the invalid schedule item error from the backend', async () => {
    vi.mocked(getSchedule).mockResolvedValue([])
    vi.mocked(createScheduleItem).mockRejectedValue(
      new ApiError(422, { error_code: 'INVALID_SCHEDULE_ITEM' }),
    )
    render(<ScheduleManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Brak punktów programu.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Tytuł'), {
      target: { value: 'Poza ramami' },
    })
    fireEvent.change(screen.getByLabelText('Początek'), {
      target: { value: '2030-06-01T11:00' },
    })
    fireEvent.change(screen.getByLabelText('Koniec'), {
      target: { value: '2030-06-01T12:00' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sprawdź godziny: punkt programu musi mieścić się w ramach hackathonu i kończyć się po rozpoczęciu.',
    )
  })

  it('deletes an agenda item only after confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    vi.mocked(getSchedule).mockResolvedValue([scheduleItem])
    vi.mocked(deleteScheduleItem).mockResolvedValue(undefined)
    render(<ScheduleManagerPanel hackathonPublicId="hackathon-id" />)

    expect((await screen.findAllByText('Otwarcie')).length).toBe(2)
    fireEvent.click(screen.getByRole('button', { name: 'Usuń punkt programu' }))
    expect(deleteScheduleItem).not.toHaveBeenCalled()
    expect(confirmSpy).toHaveBeenCalledWith('Czy na pewno usunąć ten punkt programu?')

    confirmSpy.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'Usuń punkt programu' }))
    expect(await screen.findByText('Brak punktów programu.')).toBeInTheDocument()
    expect(deleteScheduleItem).toHaveBeenCalledWith('hackathon-id', 'item-1')
  })
})
