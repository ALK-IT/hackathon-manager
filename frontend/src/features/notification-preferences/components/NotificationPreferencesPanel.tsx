import { useEffect, useState } from 'react'
import { Alert, Label, Spinner, Switch } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '../api/notificationPreferencesApi'
import type { NotificationKind, NotificationPreference } from '../types'

const NOTIFICATION_KINDS: NotificationKind[] = [
  'registration_status_changed',
  'article_published',
  'competition_category_published',
  'team_changed',
  'schedule_item_added',
  'signup_promoted',
]

export function NotificationPreferencesPanel() {
  const { t } = useTranslation()
  const [preferences, setPreferences] = useState<NotificationPreference[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [pendingKinds, setPendingKinds] = useState<Set<string>>(new Set())

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function load() {
      try {
        const data = await getNotificationPreferences(controller.signal)
        if (!controller.signal.aborted) setPreferences(data.items)
      } catch {
        if (!controller.signal.aborted) setLoadError(t.preferencesLoadError)
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [t])

  async function handleToggle(
    kind: NotificationKind,
    channel: 'in_app' | 'email',
    value: boolean,
  ) {
    const current = preferences.find((item) => item.kind === kind)
    if (!current) return

    const previous = preferences
    const next = preferences.map((item) =>
      item.kind === kind ? { ...item, [channel]: value } : item,
    )
    setPreferences(next)
    setActionError(null)
    setPendingKinds((kinds) => new Set(kinds).add(kind))

    try {
      const updated = next.find((item) => item.kind === kind)!
      const saved = await updateNotificationPreferences([
        { kind, in_app: updated.in_app, email: updated.email },
      ])
      setPreferences(saved.items)
    } catch {
      setPreferences(previous)
      setActionError(t.preferencesSaveError)
    } finally {
      setPendingKinds((kinds) => {
        const updated = new Set(kinds)
        updated.delete(kind)
        return updated
      })
    }
  }

  if (isLoading) return <Spinner label={t.preferencesLoading} />

  return (
    <section aria-labelledby="notification-preferences-heading" className="grid gap-3">
      <h2 id="notification-preferences-heading" className="text-lg font-semibold tracking-tight">
        {t.notificationsTitle}
      </h2>
      {loadError && <Alert variant="error">{loadError}</Alert>}
      {actionError && <Alert variant="error">{actionError}</Alert>}
      <ul className="grid gap-3">
        {preferences
          .filter((item) => NOTIFICATION_KINDS.includes(item.kind))
          .map((item) => {
            const labels: Record<NotificationKind, string> = {
              registration_status_changed: t.preference_registration_status_changed,
              article_published: t.preference_article_published,
              competition_category_published: t.preference_competition_category_published,
              team_changed: t.preference_team_changed,
              schedule_item_added: t.preference_schedule_item_added,
              signup_promoted: t.preference_signup_promoted,
            }

            return (
            <li
              key={item.kind}
              className="grid gap-2 rounded-lg border border-border p-4 sm:grid-cols-[1fr_auto] sm:items-center"
            >
              <span className="text-sm font-medium">{labels[item.kind]}</span>
              <span className="flex items-center gap-4">
                <span className="flex items-center gap-2">
                  <Label htmlFor={`preference-in-app-${item.kind}`} className="text-xs text-muted-foreground">
                    {t.inAppNotifications}
                  </Label>
                  <Switch
                    id={`preference-in-app-${item.kind}`}
                    aria-label={`preference-in-app-${item.kind}`}
                    checked={item.in_app}
                    disabled={pendingKinds.has(item.kind)}
                    onCheckedChange={(checked) => void handleToggle(item.kind, 'in_app', checked)}
                  />
                </span>
                <span className="flex items-center gap-2">
                  <Label htmlFor={`preference-email-${item.kind}`} className="text-xs text-muted-foreground">
                    {t.emailNotifications}
                  </Label>
                  <Switch
                    id={`preference-email-${item.kind}`}
                    aria-label={`preference-email-${item.kind}`}
                    checked={item.email}
                    disabled={pendingKinds.has(item.kind)}
                    onCheckedChange={(checked) => void handleToggle(item.kind, 'email', checked)}
                  />
                </span>
              </span>
            </li>
            )
          })}
      </ul>
    </section>
  )
}
