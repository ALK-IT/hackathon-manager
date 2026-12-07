import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Badge,
  Button,
  Card,
  Label,
  Spinner,
  Textarea,
} from '../../../components/ui'
import {
  applyToTeam,
  getTeamBoard,
  withdrawTeamApplication,
} from '../api/teamBoardApi'
import type { TeamBoardEntry } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import { ApiError } from '../../../lib/api/client'
import {
  getApplyErrorMessage,
  getTeamBoardErrorMessage,
  getWithdrawErrorMessage,
} from '../utils/teamBoardMessages'

interface TeamBoardPanelProps {
  hackathonPublicId: string
}

export function TeamBoardPanel({ hackathonPublicId }: TeamBoardPanelProps) {
  const { language, t } = useTranslation()
  const [teams, setTeams] = useState<TeamBoardEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [appliedTeamId, setAppliedTeamId] = useState<string | null>(null)
  const [applyTeam, setApplyTeam] = useState<TeamBoardEntry | null>(null)
  const [applyMessage, setApplyMessage] = useState('')
  const [busyTeamId, setBusyTeamId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function loadBoard() {
      try {
        const data = await getTeamBoard(hackathonPublicId, controller.signal)
        if (!controller.signal.aborted) setTeams(data.items)
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (!controller.signal.aborted) setLoadError(getTeamBoardErrorMessage(error, language))
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadBoard()
    return () => controller.abort()
  }, [hackathonPublicId, language, requestVersion])

  async function handleSubmitApplication(event: FormEvent<HTMLFormElement>) {
    if (!applyTeam) return
    event.preventDefault()
    setBusyTeamId(applyTeam.public_id)
    setActionError(null)
    setSuccessMessage(null)

    try {
      await applyToTeam(hackathonPublicId, applyTeam.public_id, {
        message: applyMessage.trim() || undefined,
      })
      setAppliedTeamId(applyTeam.public_id)
      setApplyTeam(null)
      setApplyMessage('')
      setSuccessMessage(t.teamApplicationSent)
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.errorCode === 'TEAM_APPLICATION_EXISTS'
      ) {
        setAppliedTeamId(applyTeam.public_id)
        setApplyTeam(null)
        setApplyMessage('')
      }
      setActionError(getApplyErrorMessage(error, language))
    } finally {
      setBusyTeamId(null)
    }
  }

  async function handleWithdraw(team: TeamBoardEntry) {
    setBusyTeamId(team.public_id)
    setActionError(null)
    setSuccessMessage(null)

    try {
      await withdrawTeamApplication(hackathonPublicId, team.public_id)
      setAppliedTeamId((current) => (current === team.public_id ? null : current))
      setSuccessMessage(t.teamApplicationWithdrawn)
    } catch (error) {
      setActionError(getWithdrawErrorMessage(error, language))
    } finally {
      setBusyTeamId(null)
    }
  }

  return (
    <section aria-labelledby="teams-board-heading" className="grid gap-4">
      <h2 id="teams-board-heading" className="text-xl font-semibold tracking-tight">
        {t.teamsBoardTitle}
      </h2>

      {actionError && <Alert variant="error">{actionError}</Alert>}
      {successMessage && <Alert>{successMessage}</Alert>}

      {isLoading && (
        <Spinner label={language === 'en' ? 'Loading teams…' : 'Ładowanie drużyn…'} />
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

      {!isLoading && !loadError && teams.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.teamsBoardEmpty}</p>
      )}

      {!isLoading && !loadError && teams.length > 0 && (
        <ul className="grid gap-4">
          {teams.map((team) => (
            <li key={team.public_id}>
              <Card className="grid gap-2 p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{team.name}</strong>
                  <Badge>
                    {team.members}/{team.max_team_size} {t.scheduleSeats}
                  </Badge>
                  <Badge variant="success">
                    {team.free_seats} {t.teamsBoardFreeSeats}
                  </Badge>
                </div>
                {appliedTeamId === team.public_id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="warning">{t.pending}</Badge>
                    <Button
                      type="button"
                      variant="danger"
                      disabled={busyTeamId === team.public_id}
                      onClick={() => void handleWithdraw(team)}
                    >
                      {t.teamApplicationWithdraw}
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    className="justify-self-start"
                    onClick={() => {
                      setApplyTeam(team)
                      setApplyMessage('')
                      setActionError(null)
                      setSuccessMessage(null)
                    }}
                  >
                    {t.applyToTeam}
                  </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {applyTeam && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.applyToTeam}
            className="grid w-full max-w-md gap-4 rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <h3 className="text-lg font-semibold">
              {t.applyToTeam}: {applyTeam.name}
            </h3>
            <form className="grid gap-3" onSubmit={handleSubmitApplication} noValidate>
              <div className="grid gap-2">
                <Label htmlFor="team-application-message">
                  {`${t.teamApplicationMessage} (${t.optional})`}
                </Label>
                <Textarea
                  id="team-application-message"
                  value={applyMessage}
                  maxLength={500}
                  rows={4}
                  onChange={(event) => setApplyMessage(event.target.value)}
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setApplyTeam(null)
                    setApplyMessage('')
                  }}
                >
                  {t.cancel}
                </Button>
                <Button type="submit" variant="ghost" disabled={busyTeamId === applyTeam.public_id}>
                  {t.teamApplicationSubmit}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
