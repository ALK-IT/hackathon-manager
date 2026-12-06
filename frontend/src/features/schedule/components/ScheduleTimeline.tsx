import { useEffect, useState } from 'react'
import { Badge, Card } from '../../../components/ui'
import type { ScheduleItem } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import { getScheduleKindLabel } from '../utils/scheduleMessages'

interface ScheduleTimelineProps {
  items: ScheduleItem[]
  now?: number
}

function formatTime(value: string, language: 'pl' | 'en'): string {
  return new Date(value).toLocaleTimeString(language === 'en' ? 'en-US' : 'pl-PL', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatDay(value: string, language: 'pl' | 'en'): string {
  return new Date(value).toLocaleDateString(language === 'en' ? 'en-US' : 'pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function groupByDay(items: ScheduleItem[]): Array<[string, ScheduleItem[]]> {
  const sorted = [...items].sort(
    (first, second) => Date.parse(first.starts_at) - Date.parse(second.starts_at),
  )
  const groups = new Map<string, ScheduleItem[]>()
  for (const item of sorted) {
    const day = formatDay(item.starts_at, 'pl')
    const existing = groups.get(day)
    if (existing) existing.push(item)
    else groups.set(day, [item])
  }
  return [...groups.entries()]
}

export function ScheduleTimeline({ items, now }: ScheduleTimelineProps) {
  const { language, t } = useTranslation()
  const [fallbackNow, setFallbackNow] = useState(0)

  useEffect(() => {
    if (now === undefined) setFallbackNow(Date.now())
  }, [now])

  const currentMs = now ?? fallbackNow

  return (
    <ul className="grid gap-6" aria-label={t.scheduleTitle}>
      {groupByDay(items).map(([day, dayItems]) => (
        <li key={day} className="grid gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {formatDay(dayItems[0].starts_at, language)}
          </h3>
          <ul className="grid gap-3">
            {dayItems.map((item) => {
              const startMs = Date.parse(item.starts_at)
              const endMs = Date.parse(item.ends_at)
              const inProgress = currentMs >= startMs && currentMs < endMs

              return (
                <li key={item.public_id}>
                  <Card
                    className={`grid gap-1 p-4${inProgress ? ' ring-2 ring-primary' : ''}`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm">
                        {formatTime(item.starts_at, language)}–{formatTime(item.ends_at, language)}
                      </strong>
                      <span className="font-semibold">{item.title}</span>
                      <Badge>{getScheduleKindLabel(item.kind, language)}</Badge>
                      {inProgress && <Badge>{t.now}</Badge>}
                    </div>
                    {item.location && (
                      <small className="text-xs text-muted-foreground">
                        {t.locationLabel}: {item.location}
                      </small>
                    )}
                    {item.description && (
                      <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                        {item.description}
                      </p>
                    )}
                  </Card>
                </li>
              )
            })}
          </ul>
        </li>
      ))}
    </ul>
  )
}
