import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Card, Label, Select, Spinner } from '../../../components/ui'
import { FormField } from '../../auth/components/FormField'
import {
  addTeamMember,
  createTeam,
  deleteTeam,
  listTeams,
  removeTeamMember,
  renameTeam,
} from '../api/teamManagerApi'
import { getManagedRegistrations, type ManagedRegistration } from '../../registration/managementApi'
import type { TeamDetail } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import {
  getDeleteTeamErrorMessage,
  getMoveMemberErrorMessage,
  getRemoveMemberErrorMessage,
  getSaveTeamErrorMessage,
  getTeamsErrorMessage,
} from '../utils/teamManagerMessages'

interface TeamManagerPanelProps {
  hackathonPublicId: string
}

export function TeamManagerPanel({ hackathonPublicId }: TeamManagerPanelProps) {
  const { language, t } = useTranslation()
  const [teams, setTeams] = useState<TeamDetail[]>([])
  const [registrations, setRegistrations] = useState<ManagedRegistration[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [newTeamName, setNewTeamName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [renamingTeamId, setRenamingTeamId] = useState<string | null>(null)
  const [renameName, setRenameName] = useState('')
  const [selectedMembers, setSelectedMembers] = useState<Record<string, string>>({})
  const [busyTeamId, setBusyTeamId] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function loadTeams() {
      try {
        const [teamList, registrationList] = await Promise.all([
          listTeams(hackathonPublicId, { limit: 100, offset: 0, signal: controller.signal }),
          getManagedRegistrations(hackathonPublicId, {
            limit: 500,
            offset: 0,
            signal: controller.signal,
          }),
        ])
        if (controller.signal.aborted) return
        setTeams(teamList.items)
        setRegistrations(registrationList.filter((item) => item.status === 'accepted'))
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (!controller.signal.aborted) setLoadError(getTeamsErrorMessage(error, language))
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadTeams()
    return () => controller.abort()
  }, [hackathonPublicId, language, requestVersion])

  async function handleCreateTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedName = newTeamName.trim()

    if (!normalizedName) {
      setActionError(
        language === 'en' ? 'Enter the team name.' : 'Podaj nazwę drużyny.',
      )
      return
    }

    setIsSubmitting(true)
    setActionError(null)
    setSuccessMessage(null)

    try {
      const created = await createTeam(hackathonPublicId, { name: normalizedName })
      setTeams((current) => [
        ...current,
        { public_id: created.public_id, name: created.name, join_code: created.join_code, participants: [] },
      ])
      setNewTeamName('')
      setSuccessMessage(
        language === 'en'
          ? `Team added. Join code: ${created.join_code}`
          : `Drużyna została dodana. Kod dołączenia: ${created.join_code}`,
      )
    } catch (error) {
      setActionError(getSaveTeamErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleRename(team: TeamDetail) {
    const normalizedName = renameName.trim()

    if (!normalizedName) {
      setActionError(
        language === 'en' ? 'Enter the team name.' : 'Podaj nazwę drużyny.',
      )
      return
    }

    setBusyTeamId(team.public_id)
    setActionError(null)
    setSuccessMessage(null)

    try {
      await renameTeam(hackathonPublicId, team.public_id, { name: normalizedName })
      setTeams((current) =>
        current.map((item) =>
          item.public_id === team.public_id ? { ...item, name: normalizedName } : item,
        ),
      )
      setRenamingTeamId(null)
      setSuccessMessage(language === 'en' ? 'Team renamed.' : 'Nazwa drużyny została zmieniona.')
    } catch (error) {
      setActionError(getSaveTeamErrorMessage(error, language))
    } finally {
      setBusyTeamId(null)
    }
  }

  async function handleDelete(team: TeamDetail) {
    if (!window.confirm(t.confirmDeleteTeam)) return

    setBusyTeamId(team.public_id)
    setActionError(null)
    setSuccessMessage(null)

    try {
      await deleteTeam(hackathonPublicId, team.public_id)
      setTeams((current) => current.filter((item) => item.public_id !== team.public_id))
      setSuccessMessage(t.teamDeleted)
    } catch (error) {
      setActionError(getDeleteTeamErrorMessage(error, language))
    } finally {
      setBusyTeamId(null)
    }
  }

  async function handleMoveMember(team: TeamDetail) {
    const registrationPublicId = selectedMembers[team.public_id]
    if (!registrationPublicId) {
      setActionError(
        language === 'en' ? 'Select a participant first.' : 'Najpierw wybierz uczestnika.',
      )
      return
    }

    setBusyTeamId(team.public_id)
    setActionError(null)
    setSuccessMessage(null)

    try {
      const updated = await addTeamMember(hackathonPublicId, team.public_id, {
        registration_public_id: registrationPublicId,
      })
      setTeams((current) =>
        current.map((item) =>
          item.public_id === team.public_id
            ? {
                ...item,
                participants: updated.participants ?? item.participants,
              }
            : item,
        ),
      )
      setSelectedMembers((current) => ({ ...current, [team.public_id]: '' }))
      setSuccessMessage(language === 'en' ? 'Participant moved.' : 'Uczestnik został przeniesiony.')
    } catch (error) {
      setActionError(getMoveMemberErrorMessage(error, language))
    } finally {
      setBusyTeamId(null)
    }
  }

  async function handleDetachMember(team: TeamDetail, memberPublicId: string) {
    if (
      !window.confirm(
        language === 'en'
          ? 'Are you sure you want to remove this participant from the team?'
          : 'Czy na pewno wypisać tego uczestnika z drużyny?',
      )
    ) {
      return
    }

    setBusyTeamId(team.public_id)
    setActionError(null)
    setSuccessMessage(null)

    try {
      await removeTeamMember(hackathonPublicId, team.public_id, memberPublicId)
      setTeams((current) =>
        current.map((item) =>
          item.public_id === team.public_id
            ? {
                ...item,
                participants: item.participants.filter(
                  (member) => member.public_id !== memberPublicId,
                ),
              }
            : item,
        ),
      )
      setSuccessMessage(language === 'en' ? 'Participant removed.' : 'Uczestnik został wypisany.')
    } catch (error) {
      setActionError(getRemoveMemberErrorMessage(error, language))
    } finally {
      setBusyTeamId(null)
    }
  }

  return (
    <section aria-labelledby="team-manager-heading">
      <h2 id="team-manager-heading" className="text-xl font-semibold tracking-tight">
        {t.teamsTitle}
      </h2>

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
        <p className="text-sm text-muted-foreground">{t.teamsEmpty}</p>
      )}

      {teams.length > 0 && (
        <ul className="mt-4 grid gap-4">
          {teams.map((team) => (
            <li key={team.public_id}>
              <Card className="grid gap-3 p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{team.name}</strong>
                  <Badge>
                    {t.members}: {team.participants.length}
                  </Badge>
                  {team.join_code && (
                    <small className="text-xs text-muted-foreground">
                      {t.joinCode}: {team.join_code}
                    </small>
                  )}
                </div>
                {team.participants.length > 0 && (
                  <ul className="grid gap-1 text-sm">
                    {team.participants.map((member) => (
                      <li key={member.public_id} className="flex flex-wrap items-center gap-2">
                        <span>{member.name}</span>
                        <Button
                          type="button"
                          variant="danger"
                          disabled={busyTeamId === team.public_id}
                          onClick={() => void handleDetachMember(team, member.public_id)}
                        >
                          {t.detachMember}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="grid gap-2 sm:max-w-md">
                  <Label htmlFor={`team-member-select-${team.public_id}`}>{t.moveMember}</Label>
                  <div className="flex flex-wrap gap-2">
                    <Select
                      id={`team-member-select-${team.public_id}`}
                      value={selectedMembers[team.public_id] ?? ''}
                      disabled={busyTeamId === team.public_id}
                      onChange={(event) =>
                        setSelectedMembers((current) => ({
                          ...current,
                          [team.public_id]: event.target.value,
                        }))
                      }
                    >
                      <option value="">
                        {language === 'en' ? 'Select participant' : 'Wybierz uczestnika'}
                      </option>
                      {registrations.map((registration) => (
                        <option key={registration.public_id} value={registration.public_id}>
                          {registration.user.name}
                        </option>
                      ))}
                    </Select>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={busyTeamId === team.public_id}
                      onClick={() => void handleMoveMember(team)}
                    >
                      {t.moveMember}
                    </Button>
                  </div>
                </div>
                {renamingTeamId === team.public_id ? (
                  <form
                    className="grid gap-2 sm:max-w-md"
                    onSubmit={(event) => {
                      event.preventDefault()
                      void handleRename(team)
                    }}
                    noValidate
                  >
                    <FormField
                      id={`team-rename-${team.public_id}`}
                      label={t.teamName}
                      value={renameName}
                      maxLength={200}
                      required
                      onChange={(event) => setRenameName(event.target.value)}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" variant="ghost" disabled={busyTeamId === team.public_id}>
                        {language === 'en' ? 'Save' : 'Zapisz'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setRenamingTeamId(null)}
                      >
                        {t.cancel}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setRenamingTeamId(team.public_id)
                        setRenameName(team.name)
                        setActionError(null)
                        setSuccessMessage(null)
                      }}
                    >
                      {t.renameTeam}
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      disabled={busyTeamId === team.public_id}
                      onClick={() => void handleDelete(team)}
                    >
                      {t.deleteTeam}
                    </Button>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <form className="mt-6 grid gap-4" onSubmit={handleCreateTeam} noValidate>
        <h3 className="text-lg font-semibold">{t.addTeam}</h3>
        <FormField
          id="new-team-name"
          label={t.teamName}
          value={newTeamName}
          maxLength={200}
          required
          onChange={(event) => setNewTeamName(event.target.value)}
        />
        {actionError && <Alert variant="error">{actionError}</Alert>}
        {successMessage && <Alert>{successMessage}</Alert>}
        <div>
          <Button type="submit" variant="ghost" disabled={isSubmitting}>
            {isSubmitting ? t.saving : t.addTeam}
          </Button>
        </div>
      </form>
    </section>
  )
}
