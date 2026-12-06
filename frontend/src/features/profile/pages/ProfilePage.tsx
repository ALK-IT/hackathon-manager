import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert, Badge, Button, Card, Spinner } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import { useAuth } from '../../auth'
import { NotificationBell } from '../../notifications'
import { deleteRegistration } from '../../registration/api/registrationApi'
import { WithdrawRegistrationButton } from '../../registration/components/WithdrawRegistrationButton'
import { getProfileHackathons } from '../api/profileApi'
import type { ProfileHackathon } from '../types'

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

const PROFILE_HACKATHONS_PAGE_SIZE = 12
export function ProfilePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { language: currentLanguage, t } = useTranslation()
  const [hackathons, setHackathons] = useState<ProfileHackathon[]>([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dateFormatter = new Intl.DateTimeFormat(currentLanguage === 'pl' ? 'pl-PL' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const statusLabels = {
    pending: t.profilePending,
    accepted: t.profileAccepted,
    rejected: t.profileRejected,
  }
  const statusBadgeVariants = {
    pending: 'warning',
    accepted: 'success',
    rejected: 'destructive',
  } as const
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const [loadedAt] = useState(() => Date.now())

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    getProfileHackathons(PROFILE_HACKATHONS_PAGE_SIZE, 0, controller.signal)
      .then((response) => {
        if (active) {
          setHackathons(response.items)
          setTotal(response.total)
        }
      })
      .catch((requestError: unknown) => {
        if (
          active &&
          !(requestError instanceof DOMException && requestError.name === 'AbortError')
        ) {
          setError(t.profileLoadError)
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [t.profileLoadError])

  async function loadMoreHackathons() {
    setIsLoadingMore(true)
    setLoadMoreError(null)
    try {
      const response = await getProfileHackathons(
        PROFILE_HACKATHONS_PAGE_SIZE,
        hackathons.length,
      )
      setHackathons((current) => {
        const knownRegistrationIds = new Set(
          current.map((hackathon) => hackathon.registration_public_id),
        )
        return [
          ...current,
          ...response.items.filter(
            (hackathon) =>
              !knownRegistrationIds.has(hackathon.registration_public_id),
          ),
        ]
      })
      setTotal(response.total)
    } catch {
      setLoadMoreError(t.profileLoadMoreError)
    } finally {
      setIsLoadingMore(false)
    }
  }

  async function withdrawRegistration(registrationPublicId: string) {
    await deleteRegistration(registrationPublicId)
    setHackathons((current) =>
      current.filter(
        (hackathon) => hackathon.registration_public_id !== registrationPublicId,
      ),
    )
    setTotal((current) => Math.max(0, current - 1))
  }

  if (!user) return null

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <nav
        className="mb-6 flex flex-wrap items-center justify-between gap-4"
        aria-label={t.profileNavigation}
      >
        <Link to="/hackathons" className="text-sm font-medium text-primary hover:underline">
          {t.backToHackathons}
        </Link>
        <NotificationBell />
      </nav>

      <Card className="grid items-center gap-6 border-0 p-8 shadow-lg md:grid-cols-[auto_1fr_auto]">
        <div
          className="grid size-20 place-items-center rounded-3xl bg-gradient-to-br from-primary to-primary/70 text-2xl font-bold tracking-wider text-primary-foreground"
          aria-hidden="true"
        >
          {initials(user.name)}
        </div>
        <div className="grid gap-1">
          <span className="text-xs font-semibold uppercase tracking-widest text-primary">
            {t.yourProfile}
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">{user.name}</h1>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
        <div className="flex flex-col items-start gap-4 md:items-end">
          <dl className="grid gap-3 text-sm sm:grid-cols-2 sm:gap-x-8">
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">{t.role}</dt>
              <dd className="font-medium">{user.role === 'admin' ? t.administrator : t.participant}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">{t.memberSince}</dt>
              <dd className="font-medium">{dateFormatter.format(new Date(user.created_at))}</dd>
            </div>
          </dl>
          <Button type="button" variant="ghost" onClick={() => navigate('/profile/settings')}>
            {t.settings}
          </Button>
        </div>
      </Card>

      <section className="mt-10" aria-labelledby="registrations-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div className="grid gap-1">
            <span className="text-xs font-semibold uppercase tracking-widest text-primary">
              {t.yourEvents}
            </span>
            <h2 id="registrations-heading" className="text-xl font-semibold tracking-tight">
              {t.appliedHackathons}
            </h2>
          </div>
          {!isLoading && !error && (
            <span className="grid h-9 min-w-9 place-items-center rounded-full bg-primary/10 px-2 text-sm font-bold text-primary">
              {total}
            </span>
          )}
        </div>

        {isLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner /> {t.loadingProfile}
          </div>
        )}
        {error && <Alert variant="error">{error}</Alert>}
        {!isLoading && !error && hackathons.length === 0 && (
          <Card className="grid gap-2 p-10 text-center shadow-sm">
            <h3 className="text-lg font-semibold tracking-tight">{t.noEvents}</h3>
            <p className="text-sm text-muted-foreground">{t.noEventsDescription}</p>
            <Link to="/hackathons" className="font-medium text-primary hover:underline">
              {t.findHackathon}
            </Link>
          </Card>
        )}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {hackathons.map((hackathon) => (
            <Card
              className="grid gap-3 p-5 shadow-sm transition-shadow hover:shadow-md"
              key={hackathon.registration_public_id}
            >
              <Link
                className="grid gap-2 no-underline"
                to={`/hackathons/${hackathon.hackathon_public_id}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={statusBadgeVariants[hackathon.status]}>
                    {statusLabels[hackathon.status]}
                  </Badge>
                  <span className="text-muted-foreground" aria-hidden="true">↗</span>
                </div>
                <h3 className="text-lg font-semibold tracking-tight">{hackathon.name}</h3>
                <p className="text-sm text-muted-foreground">
                  {hackathon.description || t.eventDetailsFallback}
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span>{dateFormatter.format(new Date(hackathon.start_date))} – {dateFormatter.format(new Date(hackathon.end_date))}</span>
                  {hackathon.team && <span>{t.team}: {hackathon.team.name}</span>}
                </div>
              </Link>
              {loadedAt < Date.parse(hackathon.end_date) && (
                <WithdrawRegistrationButton
                  language={currentLanguage}
                  onWithdraw={() =>
                    withdrawRegistration(hackathon.registration_public_id)
                  }
                />
              )}
            </Card>
          ))}
        </div>
        {loadMoreError && <Alert variant="error">{loadMoreError}</Alert>}
        {!isLoading && !error && hackathons.length < total && (
          <div className="mt-6 flex justify-center">
            <Button
              variant="ghost"
              disabled={isLoadingMore}
              onClick={() => void loadMoreHackathons()}
            >
              {isLoadingMore ? t.loadingMore : t.showMore}
            </Button>
          </div>
        )}
      </section>
    </main>
  )
}
