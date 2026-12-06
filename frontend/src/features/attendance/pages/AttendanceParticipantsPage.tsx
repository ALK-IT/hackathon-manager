import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Alert, Button, Card, CardContent, CardHeader } from '../../../components/ui'
import { ResourceManager } from '../../resources/components/ResourceManager'
import { SubmissionReviewPanel } from '../../evaluations/pages/SubmissionReviewPage'
import { AttendanceCheckInList } from '../components/AttendanceCheckInList'
import { AttendanceSummaryPanel } from '../components/AttendanceSummaryPanel'
import { AttendanceTeamsList } from '../components/AttendanceTeamsList'

export function AttendanceParticipantsPage() {
  const { hackathonPublicId } = useParams()
  const [params] = useSearchParams()
  const [view, setView] = useState<'summary' | 'participants' | 'teams' | 'resources' | 'solutions'>(
    params.get('view') === 'solutions' ? 'solutions' : 'participants',
  )

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <Link className="text-sm text-primary underline-offset-4 hover:underline" to={`/hackathons/${hackathonPublicId ?? ''}`}>
          Wróć do hackathonu
        </Link>
      </div>

      <Card className="space-y-6">
        <CardHeader>
          <h1 className="text-2xl font-semibold tracking-tight">Uczestnicy</h1>
          <p className="text-sm text-muted-foreground">
            Lista zaakceptowanych uczestników. Osoby, które zeskanowały kod QR,
            są oznaczone jako obecne.
          </p>
        </CardHeader>
        <CardContent>
          {hackathonPublicId ? (
            <>
              <div className="mb-6 flex flex-wrap gap-1 border-b border-border pb-2" role="tablist" aria-label="Sekcje zarządzania uczestnikami">
                <Button type="button" role="tab" variant="ghost"
                  className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${view === 'summary' ? ' bg-primary/10 text-primary' : ''}`}
                  aria-selected={view === 'summary'} aria-controls="attendance-summary-panel"
                  onClick={() => setView('summary')}>Podsumowanie</Button>
                <Button type="button" role="tab" variant="ghost"
                  className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${view === 'participants' ? ' bg-primary/10 text-primary' : ''}`}
                  aria-selected={view === 'participants'} aria-controls="attendance-participants-panel"
                  onClick={() => setView('participants')}>Uczestnicy</Button>
                <Button type="button" role="tab" variant="ghost"
                  className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${view === 'teams' ? ' bg-primary/10 text-primary' : ''}`}
                  aria-selected={view === 'teams'} aria-controls="attendance-teams-panel"
                  onClick={() => setView('teams')}>Drużyny</Button>
                <Button type="button" role="tab" variant="ghost"
                  className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${view === 'resources' ? ' bg-primary/10 text-primary' : ''}`}
                  aria-selected={view === 'resources'} aria-controls="attendance-resources-panel"
                  onClick={() => setView('resources')}>Zasoby</Button>
                <Button type="button" role="tab" variant="ghost"
                  className={`rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground${view === 'solutions' ? ' bg-primary/10 text-primary' : ''}`}
                  aria-selected={view === 'solutions'} aria-controls="attendance-solutions-panel"
                  onClick={() => setView('solutions')}>Rozwiązania</Button>
              </div>
              {view === 'summary' && <div id="attendance-summary-panel" role="tabpanel">
                <AttendanceSummaryPanel hackathonPublicId={hackathonPublicId} />
              </div>}
              {view === 'participants' && <div id="attendance-participants-panel" role="tabpanel">
                <AttendanceCheckInList hackathonPublicId={hackathonPublicId} />
              </div>}
              {view === 'teams' && <div id="attendance-teams-panel" role="tabpanel">
                <AttendanceTeamsList hackathonPublicId={hackathonPublicId} />
              </div>}
              {view === 'resources' && <div id="attendance-resources-panel" role="tabpanel">
                <ResourceManager hackathonPublicId={hackathonPublicId} />
              </div>}
              {view === 'solutions' && <div id="attendance-solutions-panel" role="tabpanel">
                <SubmissionReviewPanel hackathonPublicId={hackathonPublicId} />
              </div>}
            </>
          ) : (
            <Alert variant="error">Nieprawidłowy adres hackathonu.</Alert>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
