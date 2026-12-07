import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Card } from '../../../components/ui'
import type { ScheduleItem, ScheduleSignupResult } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import { resolveLocalizedText } from '../../../common/localization'
import {
  cancelScheduleSignup,
  signUpForScheduleItem,
} from '../api/scheduleApi'
import { ApiError } from '../../../lib/api/client'
import {
  getScheduleKindLabel,
  getScheduleSignupErrorMessage,
  getScheduleWithdrawErrorMessage,
} from '../utils/scheduleMessages'

interface ScheduleTimelineProps {
  items: ScheduleItem[]
  now?: number
  hackathonPublicId?: string
  isManager?: boolean
  onItemChange?: (item: ScheduleItem) => void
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

export function ScheduleTimeline({
  items,
  now,
  hackathonPublicId,
  isManager = false,
  onItemChange,
}: ScheduleTimelineProps) {
  const { language, t } = useTranslation()
  const [fallbackNow, setFallbackNow] = useState(0)
  const [signupStates, setSignupStates] = useState<Record<string, ScheduleSignupResult>>({})
  const [itemErrors, setItemErrors] = useState<Record<string, string | null>>({})
  const [busyItemId, setBusyItemId] = useState<string | null>(null)

  useEffect(() => {
    if (now === undefined) setFallbackNow(Date.now())
  }, [now])

  const currentMs = now ?? fallbackNow
  const canSignUp = Boolean(hackathonPublicId) && !isManager

  async function handleToggleSignup(item: ScheduleItem) {
    if (!hackathonPublicId || busyItemId) return

    const previousState = signupStates[item.public_id]
    const wasSignedUp = Boolean(previousState)
    setBusyItemId(item.public_id)
    setItemErrors((current) => ({ ...current, [item.public_id]: null }))

    try {
      if (wasSignedUp) {
        await cancelScheduleSignup(hackathonPublicId, item.public_id)
        setSignupStates((current) => {
          const next = { ...current }
          delete next[item.public_id]
          return next
        })
        if (previousState?.status === 'signed_up') {
          onItemChange?.({
            ...item,
            signups_count: Math.max(0, item.signups_count - 1),
          })
        }
      } else {
        const result = await signUpForScheduleItem(hackathonPublicId, item.public_id)
        setSignupStates((current) => ({
          ...current,
          [item.public_id]: result,
        }))
        if (result.status === 'signed_up') {
          onItemChange?.({ ...item, signups_count: item.signups_count + 1 })
        }
      }
    } catch (error) {
      if (
        !wasSignedUp &&
        error instanceof ApiError &&
        error.errorCode === 'SCHEDULE_ALREADY_SIGNED_UP'
      ) {
        setSignupStates((current) => ({
          ...current,
          [item.public_id]: { status: 'signed_up', position: null },
        }))
        return
      }
      if (
        wasSignedUp &&
        error instanceof ApiError &&
        error.errorCode === 'SCHEDULE_SIGNUP_NOT_FOUND'
      ) {
        setSignupStates((current) => {
          const next = { ...current }
          delete next[item.public_id]
          return next
        })
        return
      }
      setItemErrors((current) => ({
        ...current,
        [item.public_id]: wasSignedUp
          ? getScheduleWithdrawErrorMessage(error, language)
          : getScheduleSignupErrorMessage(error, language),
      }))
    } finally {
      setBusyItemId(null)
    }
  }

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
              const title = resolveLocalizedText(language, item.title, item.title_en)
              const description = resolveLocalizedText(
                language,
                item.description,
                item.description_en,
              )
              const signupState = signupStates[item.public_id]
              const isFull =
                item.capacity !== null &&
                !signupState &&
                item.signups_count >= item.capacity

              return (
                <li key={item.public_id}>
                  <Card
                    className={`grid gap-1 p-4${inProgress ? ' ring-2 ring-primary' : ''}`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm">
                        {formatTime(item.starts_at, language)}–{formatTime(item.ends_at, language)}
                      </strong>
                      <span className="font-semibold">{title}</span>
                      <Badge>{getScheduleKindLabel(item.kind, language)}</Badge>
                      {inProgress && <Badge>{t.now}</Badge>}
                      {item.capacity !== null && (
                        <Badge>
                          {item.signups_count}/{item.capacity} {t.scheduleSeats}
                        </Badge>
                      )}
                    </div>
                    {item.location && (
                      <small className="text-xs text-muted-foreground">
                        {t.locationLabel}: {item.location}
                      </small>
                    )}
                    {description && (
                      <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                        {description}
                      </p>
                    )}
                    {canSignUp && !item.registration_opens && (
                      <Badge variant="warning">{t.scheduleSignupsClosed}</Badge>
                    )}
                    {canSignUp && item.registration_opens && signupState && (
                      <div className="flex flex-wrap items-center gap-2">
                        {signupState.status === 'signed_up' ? (
                          <Badge variant="success">{t.scheduleSignedUp}</Badge>
                        ) : (
                          <Badge variant="warning">
                            {`${t.scheduleWaitlist} (${t.schedulePosition} ${signupState.position ?? '—'})`}
                          </Badge>
                        )}
                      </div>
                    )}
                    {canSignUp && item.registration_opens && !signupState && isFull && (
                      <Badge variant="warning">{t.scheduleFullBadge}</Badge>
                    )}
                    {canSignUp && item.registration_opens && !signupState && (
                      <Button
                        type="button"
                        variant="ghost"
                        className="justify-self-start"
                        disabled={busyItemId === item.public_id}
                        onClick={() => void handleToggleSignup(item)}
                      >
                        {t.scheduleSignupButton}
                      </Button>
                    )}
                    {canSignUp && item.registration_opens && signupState && (
                      <Button
                        type="button"
                        variant="ghost"
                        className="justify-self-start"
                        disabled={busyItemId === item.public_id}
                        onClick={() => void handleToggleSignup(item)}
                      >
                        {t.scheduleWithdrawSignup}
                      </Button>
                    )}
                    {itemErrors[item.public_id] && (
                      <Alert variant="error">{itemErrors[item.public_id]}</Alert>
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
