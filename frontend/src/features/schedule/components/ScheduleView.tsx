import { useEffect, useState } from 'react'
import { Alert, Button, Spinner } from '../../../components/ui'
import { getSchedule } from '../api/scheduleApi'
import type { ScheduleItem } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import { getScheduleErrorMessage } from '../utils/scheduleMessages'
import { ScheduleTimeline } from './ScheduleTimeline'

interface ScheduleViewProps {
  hackathonPublicId: string
}

export function ScheduleView({ hackathonPublicId }: ScheduleViewProps) {
  const { language, t } = useTranslation()
  const [items, setItems] = useState<ScheduleItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function loadSchedule() {
      try {
        const data = await getSchedule(hackathonPublicId, controller.signal)
        if (!controller.signal.aborted) setItems(data)
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (!controller.signal.aborted) setLoadError(getScheduleErrorMessage(error, language))
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadSchedule()
    return () => controller.abort()
  }, [hackathonPublicId, language, requestVersion])

  return (
    <section aria-labelledby="schedule-view-heading">
      <h2 id="schedule-view-heading" className="text-xl font-semibold tracking-tight">
        {t.scheduleTitle}
      </h2>

      {isLoading && (
        <Spinner label={language === 'en' ? 'Loading agenda…' : 'Ładowanie harmonogramu…'} />
      )}

      {loadError && (
        <div className="grid gap-2">
          <Alert variant="error">{loadError}</Alert>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setRequestVersion((value) => value + 1)}
          >
            {t.retry}
          </Button>
        </div>
      )}

      {!isLoading && !loadError && items.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.scheduleEmpty}</p>
      )}

      {!isLoading && !loadError && items.length > 0 && (
        <div className="mt-4">
          <ScheduleTimeline items={items} />
        </div>
      )}
    </section>
  )
}
