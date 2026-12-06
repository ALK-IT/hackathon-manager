import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Spinner } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import { ApiError } from '../../../lib/api/client'
import { castVote, getOwnVote, listEntries, retractVote } from '../api/competitionApi'
import type { CompetitionCategory, CompetitionEntry, CompetitionVote } from '../types'
import {
  getCastVoteErrorMessage,
  getEntriesErrorMessage,
  getRetractVoteErrorMessage,
} from '../utils/competitionMessages'

interface CategoryVotingSectionProps {
  hackathonPublicId: string
  category: CompetitionCategory
}

export function CategoryVotingSection({
  hackathonPublicId,
  category,
}: CategoryVotingSectionProps) {
  const { language, t } = useTranslation()
  const [entries, setEntries] = useState<CompetitionEntry[]>([])
  const [ownVote, setOwnVote] = useState<CompetitionVote | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isVoting, setIsVoting] = useState(false)
  const [now, setNow] = useState(0)

  useEffect(() => {
    setNow(Date.now())
  }, [])

  const votingClosed =
    category.voting_deadline !== null && now >= Date.parse(category.voting_deadline)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)
    setOwnVote(null)

    async function load() {
      try {
        const entryList = await listEntries(
          hackathonPublicId,
          category.public_id,
          controller.signal,
        )
        if (controller.signal.aborted) return
        setEntries(entryList.items)
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (controller.signal.aborted) return
        setLoadError(getEntriesErrorMessage(error, language))
        setIsLoading(false)
        return
      }
      try {
        const vote = await getOwnVote(hackathonPublicId, category.public_id, controller.signal)
        if (!controller.signal.aborted) setOwnVote(vote)
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (error instanceof ApiError && error.status === 404) return
        if (!controller.signal.aborted) setLoadError(getEntriesErrorMessage(error, language))
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [hackathonPublicId, category.public_id, language])

  async function handleCastVote(entry: CompetitionEntry) {
    setIsVoting(true)
    setActionError(null)
    setSuccessMessage(null)
    try {
      const vote = await castVote(hackathonPublicId, category.public_id, {
        entry_public_id: entry.public_id,
      })
      setOwnVote(vote)
      setSuccessMessage(t.voteSaved)
    } catch (error) {
      setActionError(getCastVoteErrorMessage(error, language))
    } finally {
      setIsVoting(false)
    }
  }

  async function handleRetractVote() {
    setIsVoting(true)
    setActionError(null)
    setSuccessMessage(null)
    try {
      await retractVote(hackathonPublicId, category.public_id)
      setOwnVote(null)
      setSuccessMessage(t.voteRetracted)
    } catch (error) {
      setActionError(getRetractVoteErrorMessage(error, language))
    } finally {
      setIsVoting(false)
    }
  }

  return (
    <div className="grid gap-2 border-t border-border pt-2">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-sm font-semibold">{t.votingTitle}</h4>
        <Badge>{votingClosed ? t.votingClosed : t.votingOpen}</Badge>
        {category.voting_deadline && (
          <small className="text-xs text-muted-foreground">
            {t.votingDeadline}:{' '}
            {new Date(category.voting_deadline).toLocaleString(
              language === 'en' ? 'en-US' : 'pl-PL',
            )}
          </small>
        )}
      </div>

      {isLoading && <Spinner label={t.votingLoading} />}
      {loadError && <Alert variant="error">{loadError}</Alert>}
      {actionError && <Alert variant="error">{actionError}</Alert>}
      {successMessage && <Alert>{successMessage}</Alert>}

      {!isLoading && !loadError && (
        <>
          {ownVote && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">
                {t.yourVote}{' '}
                <strong>
                  {entries.find((entry) => entry.public_id === ownVote.entry_id)?.team.name ??
                    t.voteUnknownEntry}
                </strong>
              </span>
              <Button
                type="button"
                variant="ghost"
                disabled={isVoting || votingClosed}
                onClick={() => void handleRetractVote()}
              >
                {t.retractVote}
              </Button>
            </div>
          )}
          {!ownVote && !votingClosed && (
            <p className="text-sm text-muted-foreground">{t.noVoteYet}</p>
          )}
          {entries.length === 0 && <p className="text-sm text-muted-foreground">{t.noEntries}</p>}
          {entries.length > 0 && (
            <ul className="grid gap-1.5">
              {entries.map((entry) => {
                const isOwnVote = ownVote?.entry_id === entry.public_id

                return (
                  <li
                    key={entry.public_id}
                    data-testid={`vote-entry-${entry.public_id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm"
                  >
                    <span className="grid gap-0.5">
                      <strong>{entry.team.name}</strong>
                      <a
                        className="break-all text-primary underline-offset-4 hover:underline"
                        href={entry.github_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {entry.github_url}
                      </a>
                    </span>
                    {isOwnVote ? (
                      <Badge>{t.votedBadge}</Badge>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={isVoting || votingClosed}
                        onClick={() => void handleCastVote(entry)}
                      >
                        {t.castVote}
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
