import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert, Button, Card, Spinner } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import {
  getManagedRegistrations,
  exportManagedRegistrations,
  updateManagedRegistration,
  type ManagedRegistration,
  type ManagedStatus,
} from '../managementApi'
import {
  getManagedRegistrationsErrorMessage,
  getManagedRegistrationStatusErrorMessage,
  isRegistrationStatusChangeLockedError,
} from '../utils/registrationMessages'

const PAGE_SIZE = 50

export function ManageRegistrationsPage() {
  const { language, t } = useTranslation()
  const labels: Record<ManagedStatus, string> = { pending: t.pending, accepted: t.accepted, rejected: t.rejected }
  const { hackathonPublicId } = useParams()
  const [registrations, setRegistrations] = useState<ManagedRegistration[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [hasNextPage, setHasNextPage] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [statusChangesLocked, setStatusChangesLocked] = useState(false)
  const [exporting, setExporting] = useState(false)
  const selected = registrations.find(({ public_id }) => public_id === selectedId)

  useEffect(() => {
    if (!hackathonPublicId) return
    const controller = new AbortController()
    setLoading(true)
    setLoadError(null)
    setRegistrations([])
    setHasNextPage(false)
    setSelectedId(null)
    getManagedRegistrations(hackathonPublicId, {
      limit: PAGE_SIZE + 1,
      offset: page * PAGE_SIZE,
      signal: controller.signal,
    })
      .then((result) => {
        setRegistrations(result.slice(0, PAGE_SIZE))
        setHasNextPage(result.length > PAGE_SIZE)
      })
      .catch((requestError: unknown) => {
        if (!(requestError instanceof Error && requestError.name === 'AbortError')) {
          setLoadError(getManagedRegistrationsErrorMessage(requestError, language))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [hackathonPublicId, language, page, reloadKey])

  async function changeStatus(status: 'accepted' | 'rejected') {
    if (!selected) return
    setUpdating(true)
    setActionError(null)
    try {
      const updated = await updateManagedRegistration(selected.public_id, status)
      setRegistrations((current) =>
        current.map((registration) =>
          registration.public_id === selected.public_id
            ? { ...registration, ...updated }
            : registration,
        ),
      )
    } catch (requestError) {
      setActionError(getManagedRegistrationStatusErrorMessage(requestError, language))
      if (isRegistrationStatusChangeLockedError(requestError)) {
        setStatusChangesLocked(true)
      }
      setReloadKey((current) => current + 1)
    } finally {
      setUpdating(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{t.applications}</h1>
        <div className="flex flex-wrap items-center gap-3">
          {hackathonPublicId && <Button type="button" variant="ghost" disabled={exporting}
            onClick={async () => {
              setExporting(true)
              setActionError(null)
              try { await exportManagedRegistrations(hackathonPublicId) }
              catch (error) { setActionError(getManagedRegistrationsErrorMessage(error, language)) }
              finally { setExporting(false) }
            }}>{exporting ? 'Eksportowanie…' : 'Eksportuj CSV'}</Button>}
          <Link
            to="/hackathons"
            className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t.backToHackathons}
          </Link>
        </div>
      </div>
      {loading && <Spinner label={t.loadingApplications} />}
      {loadError && <Alert variant="error">{loadError}</Alert>}
      {actionError && <Alert variant="error">{actionError}</Alert>}
      {!loading && registrations.length === 0 && <p className="text-sm text-muted-foreground">{t.noApplications}</p>}
      <div className="grid gap-6">
        {registrations.length > 0 && (
          <Card className="p-6">
            <ul className="grid gap-3">
              {registrations.map((registration) => (
                <li key={registration.public_id} className="flex flex-wrap items-center gap-2 text-sm">
                  {registration.user.name}
                  {registration.team && ` (${registration.team.name})`} —{' '}
                  {labels[registration.status]}{' '}
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setSelectedId(registration.public_id)}
                  >
                    {t.viewApplication}
                  </Button>
                </li>
              ))}
            </ul>
            <nav aria-label={t.applicationsPagination} className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                disabled={loading || page === 0}
                onClick={() => setPage((current) => current - 1)}
              >
                {t.previousPage}
              </Button>
              <span aria-live="polite">{t.page} {page + 1}</span>
              <Button
                type="button"
                variant="ghost"
                disabled={loading || !hasNextPage}
                onClick={() => setPage((current) => current + 1)}
              >
                {t.nextPage}
              </Button>
            </nav>
          </Card>
        )}
        {selected && (
          <Card className="grid gap-3 p-6">
            <h2 className="text-xl font-semibold">{selected.user.name}</h2>
            <p className="text-sm text-muted-foreground">{selected.user.email}</p>
            <p className="text-sm text-muted-foreground">{t.status}: {labels[selected.status]}</p>
            {selected.team && <p className="text-sm text-muted-foreground">{t.team}: {selected.team.name}</p>}
            <h3 className="font-medium">{t.answers}</h3>
            {selected.answers.length === 0 && <p className="text-sm text-muted-foreground">{t.noAnswers}</p>}
            {selected.answers.map((answer) => (
              <div key={answer.question.public_id} className="grid gap-1">
                <strong className="text-sm">{answer.question.content}</strong>
                <p className="text-sm text-muted-foreground">{answer.content}</p>
              </div>
            ))}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Button
                type="button"
                disabled={
                  updating || statusChangesLocked || selected.status === 'accepted'
                }
                onClick={() => changeStatus('accepted')}
              >
                {t.accept}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={
                  updating || statusChangesLocked || selected.status === 'rejected'
                }
                onClick={() => changeStatus('rejected')}
              >
                {t.reject}
              </Button>
            </div>
          </Card>
        )}
      </div>
    </main>
  )
}
