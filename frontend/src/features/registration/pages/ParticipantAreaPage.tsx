import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ParticipantResults } from '../../evaluations/components/ParticipantResults'
import { Leaderboard } from '../../evaluations/components/Leaderboard'
import { useHasEnded } from '../../evaluations/utils'
import { AttendanceQrScanner } from '../../attendance'
import { AnnouncementBanner, ArticleList } from '../../articles'
import { CompetitionParticipantPanel } from '../../competition'
import { ScheduleView } from '../../schedule'
import { SurveysParticipantPanel } from '../../surveys'
import { TeamBoardPanel } from '../../teams-board'
import { isHackathonInProgress } from '../../hackathons/utils/hackathonTime'
import { Alert, Button, Card, Spinner } from '../../../components/ui'
import { HackathonResourcesPanel } from '../../resources/components/HackathonResourcesPanel'
import { getParticipantArea } from '../api/registrationApi'
import { ParticipantTaskCard } from '../components/ParticipantTaskCard'
import { ChangeTeamForm } from '../components/ChangeTeamForm'
import type { ParticipantArea } from '../types'
import { getParticipantAreaErrorMessage } from '../utils/registrationMessages'
import { useTranslation } from '../../../i18n/useTranslation'

export function ParticipantAreaPage() {
  const { language, t } = useTranslation()
  const { hackathonPublicId } = useParams()
  const [params, setParams] = useSearchParams()
  const resultsRequested = params.get('view') === 'results'
  const [refresh, setRefresh] = useState(0)
  const [participantArea, setParticipantArea] = useState<ParticipantArea | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadedAt] = useState(() => Date.now())
  const [activeTab, setActiveTab] = useState<'hackathon' | 'resources' | 'articles' | 'competitions' | 'schedule' | 'surveys' | 'teams-board'>('hackathon')
  const hasEnded = useHasEnded(participantArea?.end_date ?? '')

  useEffect(() => {
    const controller = new AbortController()
    setParticipantArea(null)
    setIsLoading(true)
    setLoadError(null)

    async function loadParticipantArea() {
      if (!hackathonPublicId) {
        setLoadError(language === 'en' ? 'Invalid hackathon address.' : 'Nieprawidłowy adres hackathonu.')
        setIsLoading(false)
        return
      }

      try {
        const data = await getParticipantArea(hackathonPublicId, controller.signal)
        if (!controller.signal.aborted) setParticipantArea(data)
      } catch (error) {
        if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError')) return
        setLoadError(getParticipantAreaErrorMessage(error, language))
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadParticipantArea()
    return () => controller.abort()
  }, [hackathonPublicId, language, refresh, resultsRequested])

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <Link to="/hackathons" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          {t.backToList}
        </Link>
      </div>

      {isLoading && <Spinner label={t.loadingParticipantArea} />}
      {loadError && <Alert variant="error">{loadError}</Alert>}
      {loadError && <Button variant="ghost" onClick={() => setRefresh((value) => value + 1)}>Spróbuj ponownie</Button>}

      {participantArea && (
        <div className="grid gap-6">
          <AnnouncementBanner hackathonPublicId={participantArea.public_id} />
          <div className="flex flex-wrap gap-1 border-b border-border pb-2" role="tablist" aria-label={language === 'en' ? 'Hackathon view' : 'Widok hackathonu'}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'hackathon'}
              aria-controls="participant-hackathon-panel"
              onClick={() => setActiveTab('hackathon')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${activeTab === 'hackathon' ? ' bg-primary/10 text-primary' : ''}`}
            >
              Hackathon
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'resources'}
              aria-controls="participant-resources-panel"
              onClick={() => setActiveTab('resources')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${activeTab === 'resources' ? ' bg-primary/10 text-primary' : ''}`}
            >
              {language === 'en' ? 'My resources' : 'Moje zasoby'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'articles'}
              aria-controls="participant-articles-panel"
              onClick={() => setActiveTab('articles')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${activeTab === 'articles' ? ' bg-primary/10 text-primary' : ''}`}
            >
              {t.articlesTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'competitions'}
              aria-controls="participant-competitions-panel"
              onClick={() => setActiveTab('competitions')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${activeTab === 'competitions' ? ' bg-primary/10 text-primary' : ''}`}
            >
              {t.competitionTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'schedule'}
              aria-controls="participant-schedule-panel"
              onClick={() => setActiveTab('schedule')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${activeTab === 'schedule' ? ' bg-primary/10 text-primary' : ''}`}
            >
              {t.scheduleTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'surveys'}
              aria-controls="participant-surveys-panel"
              onClick={() => setActiveTab('surveys')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${activeTab === 'surveys' ? ' bg-primary/10 text-primary' : ''}`}
            >
              {t.surveysTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'teams-board'}
              aria-controls="participant-teams-board-panel"
              onClick={() => setActiveTab('teams-board')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${activeTab === 'teams-board' ? ' bg-primary/10 text-primary' : ''}`}
            >
              {t.teamsBoardTab}
            </button>
          </div>

          {activeTab === 'hackathon' && (
            <div id="participant-hackathon-panel" role="tabpanel">
              <div className="grid gap-6">
                <Card className="grid gap-4 p-6">
                  <h1 className="text-2xl font-semibold tracking-tight">{participantArea.name}</h1>
                  <p className="text-muted-foreground">{participantArea.description}</p>
                  {participantArea.team ? (
                    <section aria-labelledby="participant-team-heading">
                      <h2 id="participant-team-heading" className="text-lg font-semibold">
                        {language === 'en' ? 'Team' : 'Drużyna'}: {participantArea.team.name}
                      </h2>
                      <h3 className="font-medium">{t.members}</h3>
                      <ul className="grid gap-1 text-sm text-muted-foreground">
                        {participantArea.team.members.map((member) => (
                          <li key={member.public_id}>{member.name}</li>
                        ))}
                      </ul>
                      <ChangeTeamForm
                        key={participantArea.public_id}
                        hackathonPublicId={participantArea.public_id}
                        startDate={participantArea.start_date}
                        onChanged={() => setRefresh((value) => value + 1)}
                      />
                    </section>
                  ) : (
                    <p>{t.noTeam}</p>
                  )}
                </Card>

                {hasEnded && <nav aria-label="Widok uczestnika" className="flex flex-wrap items-center gap-3">
                  <Button variant="ghost" onClick={() => setParams({})}>Zadania</Button>
                  <Button variant="ghost" onClick={() => setParams({ view: 'results' })}>Zobacz wyniki</Button>
                  {resultsRequested && <Button variant="ghost" onClick={() => setRefresh((value) => value + 1)}>Odśwież wyniki</Button>}
                </nav>}

                {!hasEnded && isHackathonInProgress(
                  participantArea.start_date,
                  participantArea.end_date,
                  loadedAt,
                ) && (
                  <Card className="p-6">
                    <AttendanceQrScanner
                      hackathonPublicId={participantArea.public_id}
                    />
                  </Card>
                )}

                {hasEnded && resultsRequested ? (
                  <>
                    <ParticipantResults tasks={participantArea.tasks} />
                    {participantArea.leaderboard_visible_to_participants && (
                      <Leaderboard hackathonId={participantArea.public_id} />
                    )}
                  </>
                ) : (
                  <section aria-labelledby="participant-tasks-heading" className="grid gap-4">
                    <h2 id="participant-tasks-heading" className="text-lg font-semibold">{t.tasks}</h2>
                  {participantArea.tasks.length > 0 ? (
                    <div className="grid gap-4">
                      {participantArea.tasks.map((task) => (
                        <ParticipantTaskCard
                          key={task.public_id}
                          hackathonPublicId={participantArea.public_id}
                          task={task}
                          canSubmit={participantArea.team !== null}
                          submissionsClosed={hasEnded}
                        />
                      ))}
                    </div>
                  ) : (
                    <p>{t.noPublishedTasks}</p>
                  )}
                  </section>
                )}
              </div>
            </div>
          )}

          {activeTab === 'resources' && (
            <div id="participant-resources-panel" role="tabpanel">
              <HackathonResourcesPanel
                hackathonPublicId={participantArea.public_id}
              />
            </div>
          )}

          {activeTab === 'articles' && (
            <div id="participant-articles-panel" role="tabpanel">
              <ArticleList
                hackathonPublicId={participantArea.public_id}
              />
            </div>
          )}

          {activeTab === 'competitions' && (
            <div id="participant-competitions-panel" role="tabpanel">
              <CompetitionParticipantPanel
                hackathonPublicId={participantArea.public_id}
              />
            </div>
          )}

          {activeTab === 'schedule' && (
            <div id="participant-schedule-panel" role="tabpanel">
              <ScheduleView
                hackathonPublicId={participantArea.public_id}
              />
            </div>
          )}

          {activeTab === 'surveys' && (
            <div id="participant-surveys-panel" role="tabpanel">
              <SurveysParticipantPanel />
            </div>
          )}

          {activeTab === 'teams-board' && (
            <div id="participant-teams-board-panel" role="tabpanel">
              <TeamBoardPanel
                hackathonPublicId={participantArea.public_id}
              />
            </div>
          )}
        </div>
      )}
    </main>
  )
}
