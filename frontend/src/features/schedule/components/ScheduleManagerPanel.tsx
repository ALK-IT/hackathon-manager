import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Badge,
  Button,
  Label,
  Select,
  Spinner,
  Switch,
  Textarea,
} from '../../../components/ui'
import { FormField } from '../../auth/components/FormField'
import { LocalizedFieldTabs } from '../../../common/LocalizedFieldTabs'
import { hasEnTranslation } from '../../../common/localization'
import {
  createScheduleItem,
  deleteScheduleItem,
  downloadScheduleIcs,
  getSchedule,
  listScheduleSignups,
  updateScheduleItem,
} from '../api/scheduleApi'
import type { ScheduleItem, ScheduleItemKind, ScheduleSignupUser } from '../types'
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
  const [titleEn, setTitleEn] = useState('')
  const [description, setDescription] = useState('')
  const [descriptionEn, setDescriptionEn] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [location, setLocation] = useState('')
  const [kind, setKind] = useState<ScheduleItemKind>('talk')
  const [capacity, setCapacity] = useState('')
  const [registrationOpens, setRegistrationOpens] = useState(true)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [signupsItem, setSignupsItem] = useState<ScheduleItem | null>(null)
  const [signups, setSignups] = useState<ScheduleSignupUser[]>([])
  const [isSignupsLoading, setIsSignupsLoading] = useState(false)
  const [signupsError, setSignupsError] = useState<string | null>(null)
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedTitle = title.trim()
    const normalizedLocation = location.trim()
    const normalizedCapacity = capacity.trim()

    if (!normalizedTitle || !startsAt || !endsAt) {
      setSubmitError(
        language === 'en'
          ? 'Enter the title, start and end times.'
          : 'Uzupełnij tytuł oraz godzinę początku i końca.',
      )
      return
    }

    if (normalizedCapacity && (!Number.isInteger(Number(normalizedCapacity)) || Number(normalizedCapacity) < 1)) {
      setSubmitError(
        language === 'en'
          ? 'Capacity must be a whole number of at least 1.'
          : 'Limit miejsc musi być liczbą całkowitą większą od 0.',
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
        title_en: titleEn.trim() || undefined,
        description_en: descriptionEn.trim() || undefined,
        starts_at: new Date(startsAt).toISOString(),
        ends_at: new Date(endsAt).toISOString(),
        location: normalizedLocation || undefined,
        kind,
        capacity: normalizedCapacity ? Number(normalizedCapacity) : undefined,
        registration_opens: registrationOpens,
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
    setTitleEn('')
    setDescription('')
    setDescriptionEn('')
    setStartsAt('')
    setEndsAt('')
    setLocation('')
    setKind('talk')
    setCapacity('')
    setRegistrationOpens(true)
    setEditingItemId(null)
  }

  function startEditing(item: ScheduleItem) {
    setEditingItemId(item.public_id)
    setTitle(item.title)
    setTitleEn(item.title_en ?? '')
    setDescription(item.description ?? '')
    setDescriptionEn(item.description_en ?? '')
    setStartsAt(toLocalDateTime(item.starts_at))
    setEndsAt(toLocalDateTime(item.ends_at))
    setLocation(item.location ?? '')
    setKind(item.kind)
    setCapacity(item.capacity !== null ? String(item.capacity) : '')
    setRegistrationOpens(item.registration_opens)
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

  async function handleShowSignups(item: ScheduleItem) {
    setSignupsItem(item)
    setSignups([])
    setSignupsError(null)
    setIsSignupsLoading(true)

    try {
      const data = await listScheduleSignups(hackathonPublicId, item.public_id)
      setSignups(data.items)
    } catch {
      setSignupsError(
        language === 'en' ? 'Could not load signups.' : 'Nie udało się pobrać zapisów.',
      )
    } finally {
      setIsSignupsLoading(false)
    }
  }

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
    <section aria-labelledby="schedule-manager-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="schedule-manager-heading" className="text-xl font-semibold tracking-tight">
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
        <div className="mt-4 grid gap-4">
          <ScheduleTimeline items={items} isManager />
          <ul className="grid gap-2">
            {items.map((item) => (
              <li
                key={item.public_id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border p-3 text-sm"
              >
                <span className="font-medium">{item.title}</span>
                {!hasEnTranslation(item.title, item.title_en) && (
                  <Badge variant="warning">{t.missingEnTranslation}</Badge>
                )}
                {item.capacity !== null && (
                  <Badge>
                    {item.signups_count}/{item.capacity} {t.scheduleSeats}
                  </Badge>
                )}
                <Button type="button" variant="ghost" onClick={() => startEditing(item)}>
                  {t.editScheduleItem}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void handleShowSignups(item)}
                >
                  {t.scheduleSignupsList}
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
        <LocalizedFieldTabs
          pl={
            <FormField
              id="schedule-item-title"
              label={t.scheduleItemTitle}
              value={title}
              maxLength={200}
              required
              onChange={(event) => setTitle(event.target.value)}
            />
          }
          en={
            <FormField
              id="schedule-item-title-en"
              label={`${t.scheduleItemTitle} (EN)`}
              value={titleEn}
              maxLength={200}
              onChange={(event) => setTitleEn(event.target.value)}
            />
          }
        />
        <LocalizedFieldTabs
          pl={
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
          }
          en={
            <div className="grid gap-2">
              <Label htmlFor="schedule-item-description-en">
                {`${t.scheduleDescription} (EN)`}
              </Label>
              <Textarea
                id="schedule-item-description-en"
                value={descriptionEn}
                maxLength={10_000}
                rows={3}
                onChange={(event) => setDescriptionEn(event.target.value)}
              />
            </div>
          }
        />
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
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="schedule-item-capacity"
            label={`${t.scheduleCapacity} (${t.optional})`}
            type="number"
            min={1}
            step={1}
            value={capacity}
            onChange={(event) => setCapacity(event.target.value)}
          />
          <div className="grid content-start gap-2">
            <Label htmlFor="schedule-item-registration-opens">
              {t.scheduleRegistrationOpensToggle}
            </Label>
            <Switch
              id="schedule-item-registration-opens"
              checked={registrationOpens}
              onCheckedChange={setRegistrationOpens}
            />
          </div>
        </div>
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

      {signupsItem && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.scheduleSignupsList}
            className="grid w-full max-w-md gap-4 rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <h3 className="text-lg font-semibold">
              {t.scheduleSignupsList}: {signupsItem.title}
            </h3>
            {isSignupsLoading && <Spinner label={t.preferencesLoading} />}
            {signupsError && <Alert variant="error">{signupsError}</Alert>}
            {!isSignupsLoading && !signupsError && signups.length === 0 && (
              <p className="text-sm text-muted-foreground">{t.scheduleSignupsEmpty}</p>
            )}
            {!isSignupsLoading && signups.length > 0 && (
              <div className="grid max-h-72 gap-4 overflow-y-auto">
                <section aria-label={t.scheduleSignupsList}>
                  <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    {t.scheduleSignupsList}
                  </h4>
                  <ul className="grid gap-2">
                    {signups
                      .filter((signup) => (signup.status ?? 'signed_up') === 'signed_up')
                      .map((signup) => (
                        <li key={signup.public_id} className="grid text-sm">
                          <span className="font-medium">{signup.name}</span>
                          <span className="text-muted-foreground">{signup.email}</span>
                        </li>
                      ))}
                  </ul>
                </section>
                {signups.some((signup) => signup.status === 'waitlisted') && (
                  <section aria-label={t.scheduleWaitlistHeading}>
                    <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      {t.scheduleWaitlistHeading}
                    </h4>
                    <ul className="grid gap-2">
                      {signups
                        .filter((signup) => signup.status === 'waitlisted')
                        .sort(
                          (first, second) =>
                            (first.position ?? Number.MAX_SAFE_INTEGER) -
                            (second.position ?? Number.MAX_SAFE_INTEGER),
                        )
                        .map((signup) => (
                          <li
                            key={signup.public_id}
                            className="flex flex-wrap items-center gap-2 text-sm"
                          >
                            <span className="font-medium">{signup.name}</span>
                            <span className="text-muted-foreground">{signup.email}</span>
                            <Badge variant="warning">
                              {`${t.schedulePosition} ${signup.position ?? '—'}`}
                            </Badge>
                          </li>
                        ))}
                    </ul>
                  </section>
                )}
              </div>
            )}
            <div className="flex justify-end">
              <Button type="button" variant="ghost" onClick={() => setSignupsItem(null)}>
                {t.cancel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
