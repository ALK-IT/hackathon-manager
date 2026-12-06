import { useEffect, useState, type HTMLAttributes } from 'react'
import type { Language } from '@/features/auth'
import { cn } from '@/lib/utils'

export interface CountdownProps extends HTMLAttributes<HTMLElement> {
  startDate?: string | null
  endDate?: string | null
  language?: Language
}

interface RemainingTime {
  days: number
  hours: number
  minutes: number
  seconds: number
}

type PolishUnitForms = readonly [singular: string, paucal: string, plural: string]

function inflectPolishUnit(value: number, [singular, paucal, plural]: PolishUnitForms): string {
  if (value === 1) return singular

  const lastDigit = value % 10
  const lastTwoDigits = value % 100
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) {
    return paucal
  }

  return plural
}

function parseTimestamp(value: string | null | undefined): number | null {
  if (!value) return null

  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? null : timestamp
}

function getRemainingTime(target: number, now: number): RemainingTime {
  const totalSeconds = Math.max(0, Math.ceil((target - now) / 1000))

  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3_600),
    minutes: Math.floor((totalSeconds % 3_600) / 60),
    seconds: totalSeconds % 60,
  }
}

export function Countdown({ startDate, endDate, language = 'pl', className, ...props }: CountdownProps) {
  const [now, setNow] = useState(() => Date.now())
  const startTimestamp = parseTimestamp(startDate)
  const endTimestamp = parseTimestamp(endDate)

  useEffect(() => {
    if (endTimestamp === null || endTimestamp <= Date.now()) return

    const intervalId = window.setInterval(() => {
      const currentTime = Date.now()
      setNow(currentTime)

      if (currentTime >= endTimestamp) {
        window.clearInterval(intervalId)
      }
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [endTimestamp])

  if (endTimestamp === null) return null

  if (now >= endTimestamp) {
    return (
      <section
        {...props}
        aria-label={language === 'pl' ? 'Odliczanie czasu hackathonu' : 'Hackathon countdown'}
        className={cn('text-muted-foreground', className)}
      >
        {language === 'pl' ? 'Hackathon zakończony' : 'Hackathon ended'}
      </section>
    )
  }

  const isBeforeStart = startTimestamp !== null && now < startTimestamp
  const targetTimestamp = isBeforeStart ? startTimestamp : endTimestamp
  const label = isBeforeStart
    ? (language === 'pl' ? 'Do rozpoczęcia' : 'Until start')
    : (language === 'pl' ? 'Do zakończenia' : 'Until end')
  const remaining = getRemainingTime(targetTimestamp, now)
  const polishUnits = [
    ['days', remaining.days, inflectPolishUnit(remaining.days, ['dzień', 'dni', 'dni'])],
    [
      'hours',
      remaining.hours,
      inflectPolishUnit(remaining.hours, ['godzina', 'godziny', 'godzin']),
    ],
    [
      'minutes',
      remaining.minutes,
      inflectPolishUnit(remaining.minutes, ['minuta', 'minuty', 'minut']),
    ],
    [
      'seconds',
      remaining.seconds,
      inflectPolishUnit(remaining.seconds, ['sekunda', 'sekundy', 'sekund']),
    ],
  ] as const
  const englishUnits = [
    ['days', remaining.days, remaining.days === 1 ? 'day' : 'days'],
    ['hours', remaining.hours, remaining.hours === 1 ? 'hour' : 'hours'],
    ['minutes', remaining.minutes, remaining.minutes === 1 ? 'minute' : 'minutes'],
    ['seconds', remaining.seconds, remaining.seconds === 1 ? 'second' : 'seconds'],
  ] as const
  const units = language === 'pl' ? polishUnits : englishUnits
  const accessibleRemainingTime = units
    .map(([, value, unit]) => `${value} ${unit}`)
    .join(', ')

  return (
    <section
      {...props}
      aria-label={language === 'pl' ? 'Odliczanie czasu hackathonu' : 'Hackathon countdown'}
      className={cn('flex flex-col gap-2', className)}
    >
      <span className="text-muted-foreground">{label}</span>
      <div
        role="timer"
        aria-live="off"
        aria-label={`${label}: ${accessibleRemainingTime}`}
        className="flex flex-wrap gap-2"
      >
        {units.map(([key, value, unit]) => (
          <span
            key={key}
            className="inline-flex min-w-14 flex-col items-center rounded-md border border-border bg-card px-2 py-2 text-center"
          >
            <strong className="text-xl leading-tight">{value}</strong>
            <span className="text-sm text-muted-foreground">{unit}</span>
          </span>
        ))}
      </div>
    </section>
  )
}
