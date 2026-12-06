import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Alert, Card, Spinner } from '../../../components/ui'
import { getHackathon, updateHackathon } from '../api/hackathonsApi'
import { HackathonForm, type NormalizedHackathonValues } from '../components/HackathonForm'
import {
  getHackathonDetailsErrorMessage,
  getUpdateHackathonErrorMessage,
} from '../utils/hackathonMessages'
import type { HackathonFormValues } from '../utils/validation'
import { useTranslation } from '../../../i18n/useTranslation'

const localDate = (value: string) => {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16)
}

export function EditHackathonPage() {
  const { language, t } = useTranslation()
  const { hackathonPublicId } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState<HackathonFormValues | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!hackathonPublicId) return
    const controller = new AbortController()
    getHackathon(hackathonPublicId, controller.signal)
      .then((hackathon) =>
        setForm({
          name: hackathon.name,
          description: hackathon.description,
          startDate: localDate(hackathon.start_date),
          endDate: localDate(hackathon.end_date),
          registrationOpensAt: localDate(hackathon.registration_opens_at),
          registrationDeadline: localDate(hackathon.registration_deadline),
          capacity: hackathon.capacity?.toString() ?? '',
          maxTeamSize: hackathon.max_team_size.toString(),
        }),
      )
      .catch((requestError: unknown) => {
        if (!(requestError instanceof Error && requestError.name === 'AbortError')) {
          setError(getHackathonDetailsErrorMessage(requestError, language))
        }
      })
    return () => controller.abort()
  }, [hackathonPublicId, language])

  async function save(values: NormalizedHackathonValues) {
    if (!hackathonPublicId || !values.registration_deadline) return
    setSaving(true)
    setError(null)
    try {
      await updateHackathon(hackathonPublicId, {
        ...values,
        registration_deadline: values.registration_deadline,
      })
      navigate(`/hackathons/${hackathonPublicId}`, { replace: true })
    } catch (requestError) {
      setError(getUpdateHackathonErrorMessage(requestError, language))
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <Card className="p-6">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">{t.hackathonSettings}</h1>
        {!form && !error && <Spinner label={t.loadingSettings} />}
        {error && <div className="mb-4"><Alert variant="error">{error}</Alert></div>}
        {form && (
          <HackathonForm
            initialValues={form}
            isSubmitting={saving}
            submitLabel={t.saveHackathonSettings}
            submittingLabel={t.saving}
            registrationDeadlineRequired
            onSubmit={save}
            onCancel={() => navigate(-1)}
          />
        )}
      </Card>
    </main>
  )
}
