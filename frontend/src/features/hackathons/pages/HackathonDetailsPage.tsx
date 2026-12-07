import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Alert, Button, Card, Countdown, Spinner } from '../../../components/ui'
import { AttendanceQrGenerator } from '../../attendance'
import { AnnouncementBanner, ArticleList, ArticleManagerPanel } from '../../articles'
import { CompetitionManagerPanel, PublicCategoriesList } from '../../competition'
import { TeamManagerPanel } from '../../teams-manager'
import { JuryManagerPanel, JurorMyCategoriesPanel } from '../../jury'
import { ScheduleManagerPanel, ScheduleView } from '../../schedule'
import { StatsPanel } from '../../stats'
import { CertificatesManagerPanel } from '../../certificates'
import { SurveysManagerPanel } from '../../surveys'
import { useAuth } from '../../auth'
import { useTranslation } from '../../../i18n/useTranslation'
import { addCoOrganizer, getHackathon } from '../api/hackathonsApi'
import { CoOrganizerAutocomplete } from '../components/CoOrganizerAutocomplete'
import { HackathonTaskManager } from '../components/HackathonTaskManager'
import type { HackathonDetails, UserSummary } from '../types'
import {
  getAddCoOrganizerErrorMessage,
  getHackathonDetailsErrorMessage,
} from '../utils/hackathonMessages'
import { isHackathonInProgress } from '../utils/hackathonTime'

export function HackathonDetailsPage() {
  const { language, t } = useTranslation()
  const navigate = useNavigate()
  const { hackathonPublicId } = useParams()
  const { user, isLoading: isAuthLoading } = useAuth()
  const [hackathon, setHackathon] = useState<HackathonDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [coOrganizerName, setCoOrganizerName] = useState('')
  const [selectedCandidate, setSelectedCandidate] = useState<UserSummary | null>(null)
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [activeTab, setActiveTab] = useState<'details' | 'co-organizers' | 'tasks' | 'attendance' | 'articles' | 'competitions' | 'teams' | 'schedule' | 'jury' | 'stats' | 'certificates' | 'surveys'>('details')
  const [publicTab, setPublicTab] = useState<'info' | 'agenda' | 'articles' | 'categories'>('info')

  useEffect(() => {
    const controller = new AbortController()

    async function loadHackathon() {
      if (isAuthLoading) return

      if (!hackathonPublicId) {
        setLoadError(language === 'en' ? 'Invalid hackathon address.' : 'Nieprawidłowy adres hackathonu.')
        setIsLoading(false)
        return
      }

      try {
        setHackathon(await getHackathon(hackathonPublicId, controller.signal))
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
          setLoadError(getHackathonDetailsErrorMessage(error, language))
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadHackathon()
    return () => controller.abort()
  }, [hackathonPublicId, isAuthLoading, language])

  async function handleAddCoOrganizer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!hackathonPublicId || !hackathon || hackathon.access_level !== 'owner') return

    if (!selectedCandidate) {
      setFieldError(language === 'en' ? 'Select a user from the suggestions.' : 'Wybierz użytkownika z listy podpowiedzi.')
      return
    }

    setFieldError(undefined)
    setSubmitError(null)
    setSuccessMessage(null)
    setIsSubmitting(true)

    try {
      const updatedHackathon = await addCoOrganizer(hackathonPublicId, {
        user_public_id: selectedCandidate.public_id,
      })
      const addedCoOrganizer = updatedHackathon.co_organizers.find(
        (user) => user.public_id === selectedCandidate.public_id,
      )
      setHackathon(updatedHackathon)
      setCoOrganizerName('')
      setSelectedCandidate(null)
      setSuccessMessage(
        addedCoOrganizer
          ? `Dodano współorganizatora: ${addedCoOrganizer.name}.`
          : language === 'en' ? 'Co-organizer added.' : 'Dodano współorganizatora.',
      )
    } catch (error) {
      setSubmitError(getAddCoOrganizerErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <Link to="/hackathons" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">{t.backToList}</Link>
      </div>

      {isLoading && <Spinner label={t.loadingDetails} />}
      {loadError && <Alert variant="error">{loadError}</Alert>}

      {hackathon && (
        <div className="grid gap-6">
          {(() => {
            const canManageTasks = hackathon.access_level === 'owner' ||
              hackathon.access_level === 'co_organizer'
            const canManageAttendance = user?.role === 'admin' || canManageTasks
            const attendanceAvailable = canManageAttendance &&
              isHackathonInProgress(hackathon.start_date, hackathon.end_date)

            if (!user) {
              return <>
            <Card className="grid gap-3 p-6" id="public-preview-banner">
              <h2 className="text-lg font-semibold">{t.publicPreviewBanner}</h2>
              <p className="text-sm text-muted-foreground">{t.publicPreviewDescription}</p>
              <div>
                <Link to="/register">
                  <Button type="button">{t.register}</Button>
                </Link>
              </div>
            </Card>
            <div className="flex flex-wrap gap-1 border-b border-border pb-2" role="tablist" aria-label={language === 'en' ? 'Hackathon sections' : 'Sekcje hackathonu'}>
              <Button type="button" role="tab" variant="ghost" aria-selected={publicTab === 'info'}
                className={publicTab === 'info' ? 'bg-primary/10 text-primary' : undefined}
                aria-controls="hackathon-details-panel" onClick={() => setPublicTab('info')}>
                {t.publicInfoTab}
              </Button>
              <Button type="button" role="tab" variant="ghost" aria-selected={publicTab === 'agenda'}
                className={publicTab === 'agenda' ? 'bg-primary/10 text-primary' : undefined}
                aria-controls="hackathon-agenda-panel" onClick={() => setPublicTab('agenda')}>
                {t.scheduleTab}
              </Button>
              <Button type="button" role="tab" variant="ghost" aria-selected={publicTab === 'articles'}
                className={publicTab === 'articles' ? 'bg-primary/10 text-primary' : undefined}
                aria-controls="hackathon-articles-panel" onClick={() => setPublicTab('articles')}>
                {t.articlesTab}
              </Button>
              <Button type="button" role="tab" variant="ghost" aria-selected={publicTab === 'categories'}
                className={publicTab === 'categories' ? 'bg-primary/10 text-primary' : undefined}
                aria-controls="hackathon-categories-panel" onClick={() => setPublicTab('categories')}>
                {t.publicCategoriesTitle}
              </Button>
            </div>

            {publicTab === 'info' && <Card id="hackathon-details-panel" role="tabpanel" className="grid gap-4 p-6">
              <h1 className="text-2xl font-semibold tracking-tight">{hackathon.name}</h1>
              {hackathon.description && <p className="text-muted-foreground">{hackathon.description}</p>}
              <p className="text-sm text-muted-foreground">
                {t.term}: {new Date(hackathon.start_date).toLocaleString(language === 'en' ? 'en-US' : 'pl-PL')} –{' '}
                {new Date(hackathon.end_date).toLocaleString(language === 'en' ? 'en-US' : 'pl-PL')}
              </p>
              <Countdown startDate={hackathon.start_date} endDate={hackathon.end_date} language={language} />
              <p>{t.registration}: {hackathon.registration_open ? t.registrationOpen : t.registrationClosed}</p>
              <p>{t.organizer}: {hackathon.organizer.name}</p>
              {hackathon.capacity !== null && <p>{t.participantLimitLabel}: {hackathon.capacity}</p>}
            </Card>}

            {publicTab === 'agenda' && (
              <div id="hackathon-agenda-panel" role="tabpanel">
                <ScheduleView hackathonPublicId={hackathon.public_id} readOnly />
              </div>
            )}

            {publicTab === 'articles' && (
              <div id="hackathon-articles-panel" role="tabpanel">
                <ArticleList hackathonPublicId={hackathon.public_id} />
              </div>
            )}

            {publicTab === 'categories' && (
              <div id="hackathon-categories-panel" role="tabpanel">
                <PublicCategoriesList hackathonPublicId={hackathon.public_id} />
              </div>
            )}
              </>
            }

            return <>
          <AnnouncementBanner hackathonPublicId={hackathon.public_id} />
          <div className="flex flex-wrap gap-1 border-b border-border pb-2" role="tablist" aria-label={language === 'en' ? 'Hackathon sections' : 'Sekcje hackathonu'}>
            <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'details'}
              className={activeTab === 'details' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-details-panel" onClick={() => setActiveTab('details')}>
              {language === 'en' ? 'Information' : 'Informacje'}
            </Button>
            <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'co-organizers'}
              className={activeTab === 'co-organizers' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-co-organizers-panel" onClick={() => setActiveTab('co-organizers')}>
              {t.coOrganizers}
            </Button>
            {canManageTasks && <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'tasks'}
              className={activeTab === 'tasks' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-tasks-panel" onClick={() => setActiveTab('tasks')}>
              {language === 'en' ? 'Tasks' : 'Zadania'}
            </Button>}
            {canManageTasks && <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'articles'}
              className={activeTab === 'articles' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-articles-panel" onClick={() => setActiveTab('articles')}>
              {t.articlesTab}
            </Button>}
            {canManageTasks && <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'competitions'}
              className={activeTab === 'competitions' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-competitions-panel" onClick={() => setActiveTab('competitions')}>
              {t.competitionTab}
            </Button>}
            {canManageTasks && <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'teams'}
              className={activeTab === 'teams' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-teams-panel" onClick={() => setActiveTab('teams')}>
              {t.teamsTab}
            </Button>}
            {canManageTasks && <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'stats'}
              className={activeTab === 'stats' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-stats-panel" onClick={() => setActiveTab('stats')}>
              {t.statsTab}
            </Button>}
            {canManageTasks && <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'surveys'}
              className={activeTab === 'surveys' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-surveys-panel" onClick={() => setActiveTab('surveys')}>
              {t.surveysTab}
            </Button>}
            {canManageTasks && <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'certificates'}
              className={activeTab === 'certificates' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-certificates-panel" onClick={() => setActiveTab('certificates')}>
              {t.certificatesTab}
            </Button>}
            <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'schedule'}
              className={activeTab === 'schedule' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-schedule-panel" onClick={() => setActiveTab('schedule')}>
              {t.scheduleTab}
            </Button>
            <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'jury'}
              className={activeTab === 'jury' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-jury-panel" onClick={() => setActiveTab('jury')}>
              {t.juryTab}
            </Button>
            {canManageAttendance && <Button type="button" variant="ghost"
              onClick={() => navigate(`/hackathons/${hackathon.public_id}/attendance`)}>
              {language === 'en' ? 'Participants' : 'Uczestnicy'}
            </Button>}
            {attendanceAvailable && <Button type="button" role="tab" variant="ghost" aria-selected={activeTab === 'attendance'}
              className={activeTab === 'attendance' ? 'bg-primary/10 text-primary' : undefined}
              aria-controls="hackathon-attendance-panel" onClick={() => setActiveTab('attendance')}>
              {language === 'en' ? 'QR check-in' : 'Kod QR'}
            </Button>}
          </div>

          {activeTab === 'details' && <Card id="hackathon-details-panel" role="tabpanel" className="grid gap-4 p-6">
            <h1 className="text-2xl font-semibold tracking-tight">{hackathon.name}</h1>
            {hackathon.description && <p className="text-muted-foreground">{hackathon.description}</p>}
            <p className="text-sm text-muted-foreground">
              {t.term}: {new Date(hackathon.start_date).toLocaleString(language === 'en' ? 'en-US' : 'pl-PL')} –{' '}
              {new Date(hackathon.end_date).toLocaleString(language === 'en' ? 'en-US' : 'pl-PL')}
            </p>
            <Countdown startDate={hackathon.start_date} endDate={hackathon.end_date} language={language} />
            <p>{t.registration}: {hackathon.registration_open ? t.registrationOpen : t.registrationClosed}</p>
            <p>{t.organizer}: {hackathon.organizer.name}</p>
            <p>
              Maksymalna wielkość drużyny: {hackathon.max_team_size}
            </p>
            {hackathon.capacity !== null && <p>{t.participantLimitLabel}: {hackathon.capacity}</p>}
            {hackathon.registration_open && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => navigate(`/hackathons/${hackathon.public_id}/register`)}
              >
                Zarejestruj się
              </Button>
            )}
          </Card>}

          {activeTab === 'co-organizers' && <Card id="hackathon-co-organizers-panel" role="tabpanel" className="grid gap-4 p-6">
            <h2 className="text-lg font-semibold">{t.coOrganizers}</h2>
            {hackathon.co_organizers.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.noCoOrganizers}</p>
            ) : (
              <ul className="list-disc space-y-1 pl-5">
                {hackathon.co_organizers.map((coOrganizer) => (
                  <li key={coOrganizer.public_id}>{coOrganizer.name}</li>
                ))}
              </ul>
            )}

            {hackathon.access_level === 'owner' && (
              <form className="mt-2 grid gap-4" onSubmit={handleAddCoOrganizer} noValidate>
                <CoOrganizerAutocomplete
                  hackathonPublicId={hackathon.public_id}
                  query={coOrganizerName}
                  selectedCandidate={selectedCandidate}
                  error={fieldError}
                  onQueryChange={(query) => {
                    setCoOrganizerName(query)
                    setSelectedCandidate(null)
                    setFieldError(undefined)
                    setSuccessMessage(null)
                  }}
                  onCandidateSelect={(candidate) => {
                    setSelectedCandidate(candidate)
                    setCoOrganizerName(candidate.name)
                    setFieldError(undefined)
                  }}
                />
                {submitError && <Alert variant="error">{submitError}</Alert>}
                {successMessage && <Alert>{successMessage}</Alert>}
                <Button type="submit" variant="ghost" disabled={isSubmitting}>
                  {isSubmitting ? t.adding : t.addCoOrganizer}
                </Button>
              </form>
            )}
          </Card>}

          {activeTab === 'tasks' && canManageTasks && (
            <Card id="hackathon-tasks-panel" role="tabpanel" className="p-6">
              <HackathonTaskManager
                hackathonPublicId={hackathon.public_id}
                hackathonStartDate={hackathon.start_date}
                hackathonEndDate={hackathon.end_date}
              />
            </Card>
          )}

          {activeTab === 'articles' && canManageTasks && (
            <Card id="hackathon-articles-panel" role="tabpanel" className="p-6">
              <ArticleManagerPanel
                hackathonPublicId={hackathon.public_id}
              />
            </Card>
          )}

          {activeTab === 'competitions' && canManageTasks && (
            <Card id="hackathon-competitions-panel" role="tabpanel" className="p-6">
              <CompetitionManagerPanel
                hackathonPublicId={hackathon.public_id}
              />
            </Card>
          )}

          {activeTab === 'teams' && canManageTasks && (
            <Card id="hackathon-teams-panel" role="tabpanel" className="p-6">
              <TeamManagerPanel
                hackathonPublicId={hackathon.public_id}
              />
            </Card>
          )}

          {activeTab === 'stats' && canManageTasks && (
            <Card id="hackathon-stats-panel" role="tabpanel" className="p-6">
              <StatsPanel hackathonPublicId={hackathon.public_id} />
            </Card>
          )}

          {activeTab === 'surveys' && canManageTasks && (
            <Card id="hackathon-surveys-panel" role="tabpanel" className="p-6">
              <SurveysManagerPanel hackathonPublicId={hackathon.public_id} />
            </Card>
          )}

          {activeTab === 'certificates' && canManageTasks && (
            <Card id="hackathon-certificates-panel" role="tabpanel" className="p-6">
              <CertificatesManagerPanel hackathonPublicId={hackathon.public_id} />
            </Card>
          )}

          {activeTab === 'schedule' && (
            <Card id="hackathon-schedule-panel" role="tabpanel" className="p-6">
              {canManageTasks ? (
                <ScheduleManagerPanel
                  hackathonPublicId={hackathon.public_id}
                />
              ) : (
                <ScheduleView
                  hackathonPublicId={hackathon.public_id}
                />
              )}
            </Card>
          )}

          {activeTab === 'jury' && (
            <Card id="hackathon-jury-panel" role="tabpanel" className="grid gap-6 p-6">
              {canManageTasks && (
                <JuryManagerPanel hackathonPublicId={hackathon.public_id} />
              )}
              <JurorMyCategoriesPanel hackathonPublicId={hackathon.public_id} />
            </Card>
          )}

          {activeTab === 'attendance' && attendanceAvailable && (
              <Card id="hackathon-attendance-panel" role="tabpanel" className="grid gap-4 p-6">
                <AttendanceQrGenerator
                  hackathonPublicId={hackathon.public_id}
                />
                <div>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      navigate(
                        `/hackathons/${hackathon.public_id}/attendance`,
                      )
                    }
                  >
                    Pokaż uczestników
                  </Button>
                </div>
              </Card>
            )}
            </>
          })()}
        </div>
      )}
    </main>
  )
}
