import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createScheduleItem,
  deleteScheduleItem,
  listScheduleSignups,
  getSchedule,
} from '../api/scheduleApi'
import { ApiError } from '../../../lib/api/client'
import type { ScheduleItem } from '../types'
import { ScheduleManagerPanel } from './ScheduleManagerPanel'

vi.mock('../api/scheduleApi', () => ({
  createScheduleItem: vi.fn(),
  deleteScheduleItem: vi.fn(),
  downloadScheduleIcs: vi.fn(),
  getSchedule: vi.fn(),
  listScheduleSignups: vi.fn(),
  signUpForScheduleItem: vi.fn(),
  cancelScheduleSignup: vi.fn(),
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
  capacity: null,
  registration_opens: true,
  signups_count: 0,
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
      title_en: undefined,
      description_en: undefined,
      starts_at: new Date('2030-06-01T11:00').toISOString(),
      ends_at: new Date('2030-06-01T12:00').toISOString(),
      location: undefined,
      kind: 'workshop',
      capacity: undefined,
      registration_opens: true,
    })
    expect(screen.getAllByText('Prelekcja otwierająca').length).toBe(2)
  })

  it('has PL/EN tabs in the form and submits both language fields', async () => {
    vi.mocked(getSchedule).mockResolvedValue([])
    vi.mocked(createScheduleItem).mockResolvedValue({
      ...scheduleItem,
      public_id: 'item-2',
      title: 'Otwarcie',
      title_en: 'Opening',
    })
    render(<ScheduleManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Brak punktów programu.')).toBeInTheDocument()

    expect(screen.getAllByRole('tab', { name: 'Polski' }).length).toBe(2)
    expect(screen.getAllByRole('tab', { name: 'English' }).length).toBe(2)

    fireEvent.change(screen.getByLabelText('Tytuł'), {
      target: { value: 'Otwarcie' },
    })
    fireEvent.change(screen.getByLabelText('Początek'), {
      target: { value: '2030-06-01T11:00' },
    })
    fireEvent.change(screen.getByLabelText('Koniec'), {
      target: { value: '2030-06-01T12:00' },
    })
    fireEvent.change(screen.getByLabelText('Limit miejsc (opcjonalne)'), {
      target: { value: '30' },
    })
    fireEvent.change(screen.getByLabelText('Opis'), {
      target: { value: 'Ceremonia otwarcia.' },
    })

    fireEvent.mouseDown(screen.getAllByRole('tab', { name: 'English' })[0])
    fireEvent.change(screen.getByLabelText('Tytuł (EN)'), {
      target: { value: 'Opening' },
    })
    fireEvent.mouseDown(screen.getAllByRole('tab', { name: 'English' })[1])
    fireEvent.change(screen.getByLabelText('Opis (EN)'), {
      target: { value: 'Opening ceremony.' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Zapisz' }))

    expect(await screen.findByText('Punkt programu został dodany.')).toBeInTheDocument()
    expect(createScheduleItem).toHaveBeenCalledWith(
      'hackathon-id',
      expect.objectContaining({
        title: 'Otwarcie',
        description: 'Ceremonia otwarcia.',
        title_en: 'Opening',
        description_en: 'Opening ceremony.',
        capacity: 30,
        registration_opens: true,
      }),
    )
  })

  it('shows signups in a dialog for a selected agenda item', async () => {
    vi.mocked(getSchedule).mockResolvedValue([{ ...scheduleItem, capacity: 10, signups_count: 2 }])
    vi.mocked(listScheduleSignups).mockResolvedValue({
      items: [
        { public_id: 'user-1', name: 'Anna Kowalska', email: 'anna@example.com', status: 'signed_up', position: null },
        { public_id: 'user-2', name: 'Piotr Nowak', email: 'piotr@example.com', status: 'waitlisted', position: 1 },
      ],
    })
    render(<ScheduleManagerPanel hackathonPublicId="hackathon-id" />)

    expect((await screen.findAllByText('Otwarcie')).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Zapisani' }))

    expect(await screen.findByText('anna@example.com')).toBeInTheDocument()
    expect(screen.getByText('Anna Kowalska')).toBeInTheDocument()
    expect(screen.getByText('piotr@example.com')).toBeInTheDocument()
    expect(screen.getByText('pozycja 1')).toBeInTheDocument()
    expect(listScheduleSignups).toHaveBeenCalledWith('hackathon-id', 'item-1')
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
