import { useEffect, useState } from 'react'
import { Alert, Button, Spinner } from '../../../components/ui'
import { downloadScheduleIcs, getSchedule } from '../api/scheduleApi'
import type { ScheduleItem } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import { getScheduleErrorMessage } from '../utils/scheduleMessages'
import { ScheduleTimeline } from './ScheduleTimeline'

interface ScheduleViewProps {
  hackathonPublicId: string
  readOnly?: boolean
}

export function ScheduleView({ hackathonPublicId, readOnly = false }: ScheduleViewProps) {
  const { language, t } = useTranslation()
  const [items, setItems] = useState<ScheduleItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [icsError, setIcsError] = useState<string | null>(null)
  const [isDownloadingIcs, setIsDownloadingIcs] = useState(false)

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

  async function handleDownloadIcs() {
    setIsDownloadingIcs(true)
    setIcsError(null)
    try {
      await downloadScheduleIcs(hackathonPublicId)
    } catch {
      setIcsError(t.calendarDownloadError)
    } finally {
      setIsDownloadingIcs(false)
    }
  }

  return (
    <section aria-labelledby="schedule-view-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="schedule-view-heading" className="text-xl font-semibold tracking-tight">
          {t.scheduleTitle}
        </h2>
        <Button
          type="button"
          variant="ghost"
          disabled={isDownloadingIcs}
          onClick={() => void handleDownloadIcs()}
        >
          {t.addToCalendar}
        </Button>
      </div>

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

      {icsError && <Alert variant="error">{icsError}</Alert>}

      {!isLoading && !loadError && items.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.scheduleEmpty}</p>
      )}

      {!isLoading && !loadError && items.length > 0 && (
        <div className="mt-4">
          <ScheduleTimeline
            items={items}
            hackathonPublicId={readOnly ? undefined : hackathonPublicId}
            onItemChange={(changed) =>
              setItems((current) =>
                current.map((item) =>
                  item.public_id === changed.public_id ? changed : item,
                ),
              )
            }
          />
        </div>
      )}
    </section>
  )
}
