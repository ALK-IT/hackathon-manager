import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ScheduleItem } from '../types'
import { ScheduleTimeline } from './ScheduleTimeline'

const formatDay = (value: string) =>
  new Date(value).toLocaleDateString('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

const item = (overrides: Partial<ScheduleItem> = {}): ScheduleItem => ({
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
  ...overrides,
})

describe('ScheduleTimeline', () => {
  it('groups items by day and shows kind badges', () => {
    const items = [
      item({
        public_id: 'item-2',
        title: 'Warsztaty z Reacta',
        description: 'Praktyczne wprowadzenie.',
        starts_at: '2030-06-01T11:00:00Z',
        ends_at: '2030-06-01T13:00:00Z',
        location: 'Sala A',
        kind: 'workshop',
      }),
      item({
        public_id: 'item-3',
        title: 'Lunch',
        starts_at: '2030-06-02T13:00:00Z',
        ends_at: '2030-06-02T14:00:00Z',
        kind: 'meal',
      }),
      item(),
    ]

    render(<ScheduleTimeline items={items} now={Date.parse('2030-05-15T12:00:00Z')} />)

    expect(screen.getAllByText(formatDay('2030-06-01T09:00:00Z')).length).toBeGreaterThan(0)
    expect(screen.getAllByText(formatDay('2030-06-02T13:00:00Z')).length).toBeGreaterThan(0)
    expect(screen.getByText('Otwarcie')).toBeInTheDocument()
    expect(screen.getByText('Warsztaty z Reacta')).toBeInTheDocument()
    expect(screen.getByText('Praktyczne wprowadzenie.')).toBeInTheDocument()
    expect(screen.getByText('Miejsce: Sala A')).toBeInTheDocument()
    expect(screen.getByText('Prelekcja')).toBeInTheDocument()
    expect(screen.getByText('Warsztat')).toBeInTheDocument()
    expect(screen.getByText('Posiłek')).toBeInTheDocument()
    expect(screen.queryByText('Teraz')).not.toBeInTheDocument()
  })

  it('highlights the item currently in progress', () => {
    render(
      <ScheduleTimeline
        items={[item()]}
        now={Date.parse('2030-06-01T09:30:00Z')}
      />,
    )

    expect(screen.getByText('Otwarcie')).toBeInTheDocument()
    expect(screen.getByText('Teraz')).toBeInTheDocument()
  })

  it('sorts items within a day by start time', () => {
    const items = [
      item({
        public_id: 'item-2',
        title: 'Późny punkt',
        starts_at: '2030-06-01T18:00:00Z',
        ends_at: '2030-06-01T19:00:00Z',
        kind: 'other',
      }),
      item(),
    ]

    render(<ScheduleTimeline items={items} now={Date.parse('2030-05-15T12:00:00Z')} />)

    const opening = screen.getByText('Otwarcie')
    const lateItem = screen.getByText('Późny punkt')
    expect(opening.compareDocumentPosition(lateItem) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('Inne')).toBeInTheDocument()
  })
})
