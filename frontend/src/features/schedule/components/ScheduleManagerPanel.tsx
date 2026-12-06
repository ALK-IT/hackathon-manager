import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Button, Label, Select, Spinner, Textarea } from '../../../components/ui'
import { FormField } from '../../auth/components/FormField'
import {
  createScheduleItem,
  deleteScheduleItem,
  getSchedule,
  updateScheduleItem,
} from '../api/scheduleApi'
import type { ScheduleItem, ScheduleItemKind } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import {
  SCHEDULE_KINDS,
  getDeleteScheduleItemErrorMessage,
  getSaveScheduleItemErrorMessage,
  getScheduleErrorMessage,
} from '../utils/scheduleMessages'
import { ScheduleTimeline } from './ScheduleTimeline'

interface ScheduleManagerPanelProps {
  hackathonPublicId: string
}

function toLocalDateTime(value: string): string {
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

export function ScheduleManagerPanel({ hackathonPublicId }: ScheduleManagerPanelProps) {
  const { language, t } = useTranslation()
  const [items, setItems] = useState<ScheduleItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [location, setLocation] = useState('')
  const [kind, setKind] = useState<ScheduleItemKind>('talk')
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedTitle = title.trim()
    const normalizedLocation = location.trim()

    if (!normalizedTitle || !startsAt || !endsAt) {
      setSubmitError(
        language === 'en'
          ? 'Enter the title, start and end times.'
          : 'Uzupełnij tytuł oraz godzinę początku i końca.',
      )
      return
    }

    if (new Date(startsAt).getTime() >= new Date(endsAt).getTime()) {
      setSubmitError(
        language === 'en'
          ? 'The end time must be after the start time.'
          : 'Godzina końca musi być po godzinie początku.',
      )
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)
    setSuccessMessage(null)

    try {
      const payload = {
        title: normalizedTitle,
        description: description.trim() || undefined,
        starts_at: new Date(startsAt).toISOString(),
        ends_at: new Date(endsAt).toISOString(),
        location: normalizedLocation || undefined,
        kind,
      }
      const saved = editingItemId
        ? await updateScheduleItem(hackathonPublicId, editingItemId, payload)
        : await createScheduleItem(hackathonPublicId, payload)
      setItems((current) => {
        const next = editingItemId
          ? current.map((item) => (item.public_id === editingItemId ? saved : item))
          : [...current, saved]
        return [...next].sort(
          (first, second) => Date.parse(first.starts_at) - Date.parse(second.starts_at),
        )
      })
      resetForm()
      setSuccessMessage(
        editingItemId
          ? language === 'en'
            ? 'Agenda item updated.'
            : 'Punkt programu został zaktualizowany.'
          : language === 'en'
            ? 'Agenda item added.'
            : 'Punkt programu został dodany.',
      )
    } catch (error) {
      setSubmitError(getSaveScheduleItemErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  function resetForm() {
    setTitle('')
    setDescription('')
    setStartsAt('')
    setEndsAt('')
    setLocation('')
    setKind('talk')
    setEditingItemId(null)
  }

  function startEditing(item: ScheduleItem) {
    setEditingItemId(item.public_id)
    setTitle(item.title)
    setDescription(item.description ?? '')
    setStartsAt(toLocalDateTime(item.starts_at))
    setEndsAt(toLocalDateTime(item.ends_at))
    setLocation(item.location ?? '')
    setKind(item.kind)
    setSubmitError(null)
    setSuccessMessage(null)
  }

  function cancelEditing() {
    resetForm()
    setSubmitError(null)
  }

  async function handleDelete(item: ScheduleItem) {
    if (!window.confirm(t.confirmDeleteScheduleItem)) return

    setSubmitError(null)
    setSuccessMessage(null)

    try {
      await deleteScheduleItem(hackathonPublicId, item.public_id)
      setItems((current) => current.filter((entry) => entry.public_id !== item.public_id))
      if (editingItemId === item.public_id) cancelEditing()
    } catch (error) {
      setSubmitError(getDeleteScheduleItemErrorMessage(error, language))
    }
  }

  return (
    <section aria-labelledby="schedule-manager-heading">
      <h2 id="schedule-manager-heading" className="text-xl font-semibold tracking-tight">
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
        <div className="mt-4 grid gap-4">
          <ScheduleTimeline items={items} />
          <ul className="grid gap-2">
            {items.map((item) => (
              <li
                key={item.public_id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border p-3 text-sm"
              >
                <span className="font-medium">{item.title}</span>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => startEditing(item)}
                >
                  {t.editScheduleItem}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => void handleDelete(item)}
                >
                  {t.deleteScheduleItem}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form className="mt-6 grid gap-4" onSubmit={handleSubmit} noValidate>
        <h3 className="text-lg font-semibold">
          {editingItemId ? t.editScheduleItem : t.addScheduleItem}
        </h3>
        <FormField
          id="schedule-item-title"
          label={t.scheduleItemTitle}
          value={title}
          maxLength={200}
          required
          onChange={(event) => setTitle(event.target.value)}
        />
        <div className="grid gap-2">
          <Label htmlFor="schedule-item-description">{t.scheduleDescription}</Label>
          <Textarea
            id="schedule-item-description"
            value={description}
            maxLength={10_000}
            rows={3}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="schedule-item-starts-at"
            label={t.startsAt}
            type="datetime-local"
            value={startsAt}
            required
            onChange={(event) => setStartsAt(event.target.value)}
          />
          <FormField
            id="schedule-item-ends-at"
            label={t.endsAt}
            type="datetime-local"
            value={endsAt}
            required
            onChange={(event) => setEndsAt(event.target.value)}
          />
        </div>
        <FormField
          id="schedule-item-location"
          label={t.locationLabel}
          value={location}
          maxLength={200}
          onChange={(event) => setLocation(event.target.value)}
        />
        <div className="grid gap-2 sm:max-w-xs">
          <Label htmlFor="schedule-item-kind">{t.scheduleKind}</Label>
          <Select
            id="schedule-item-kind"
            value={kind}
            onChange={(event) => setKind(event.target.value as ScheduleItemKind)}
          >
            {SCHEDULE_KINDS.map((value) => (
              <option key={value} value={value}>
                {value === 'talk' && (language === 'en' ? 'Lecture' : 'Prelekcja')}
                {value === 'workshop' && (language === 'en' ? 'Workshop' : 'Warsztat')}
                {value === 'checkpoint' && 'Checkpoint'}
                {value === 'meal' && (language === 'en' ? 'Meal' : 'Posiłek')}
                {value === 'other' && (language === 'en' ? 'Other' : 'Inne')}
              </option>
            ))}
          </Select>
        </div>
        {submitError && <Alert variant="error">{submitError}</Alert>}
        {successMessage && <Alert>{successMessage}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="ghost" disabled={isSubmitting}>
            {isSubmitting ? t.saving : t.saveScheduleItem}
          </Button>
          {editingItemId && (
            <Button type="button" variant="ghost" onClick={cancelEditing}>
              {t.cancel}
            </Button>
          )}
        </div>
      </form>
    </section>
  )
}
