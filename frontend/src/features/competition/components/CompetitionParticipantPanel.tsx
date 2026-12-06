import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Button, Card, Input, Label, Spinner } from '../../../components/ui'
import { getOwnEntry, listCategories, upsertEntry } from '../api/competitionApi'
import { CategoryVotingSection } from './CategoryVotingSection'
import type { CompetitionCategory, CompetitionEntry } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import { resolveLocalizedText } from '../../../common/localization'
import { ApiError } from '../../../lib/api/client'
import {
  getCategoriesErrorMessage,
  getSubmitEntryErrorMessage,
} from '../utils/competitionMessages'

interface CompetitionParticipantPanelProps {
  hackathonPublicId: string
}

const REMAINING_HINT_MS = 72 * 60 * 60 * 1000

function formatDateTime(value: string, language: 'pl' | 'en'): string {
  return new Date(value).toLocaleString(language === 'en' ? 'en-US' : 'pl-PL')
}

function formatRemaining(remainingMs: number, language: 'pl' | 'en'): string {
  const hours = Math.floor(remainingMs / 3_600_000)
  if (hours >= 24) {
    const days = Math.floor(hours / 24)
    return language === 'en' ? `${days} d ${hours % 24} h` : `${days} godz. ${hours % 24} h`
  }
  if (hours >= 1) return language === 'en' ? `${hours} h` : `${hours} godz.`
  const minutes = Math.max(1, Math.ceil(remainingMs / 60_000))
  return language === 'en' ? `${minutes} min` : `${minutes} min`
}

function sortCategories(categories: CompetitionCategory[]): CompetitionCategory[] {
  return [...categories].sort(
    (first, second) =>
      Date.parse(first.submission_deadline) - Date.parse(second.submission_deadline),
  )
}

interface ParticipantEntryFormProps {
  hackathonPublicId: string
  category: CompetitionCategory
  deadlinePassed: boolean
}

function ParticipantEntryForm({
  hackathonPublicId,
  category,
  deadlinePassed,
}: ParticipantEntryFormProps) {
  const { language, t } = useTranslation()
  const [entry, setEntry] = useState<CompetitionEntry | null>(null)
  const [entryError, setEntryError] = useState<string | null>(null)
  const [githubUrl, setGithubUrl] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setEntry(null)
    setEntryError(null)

    async function loadEntry() {
      try {
        const data = await getOwnEntry(
          hackathonPublicId,
          category.public_id,
          controller.signal,
        )
        if (!controller.signal.aborted) {
          setEntry(data)
          setGithubUrl(data.github_url)
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (error instanceof ApiError && error.status === 404) {
          if (!controller.signal.aborted) setEntry(null)
          return
        }
        if (!controller.signal.aborted) setEntryError(getCategoriesErrorMessage(error, language))
      }
    }

    void loadEntry()
    return () => controller.abort()
  }, [hackathonPublicId, category.public_id, language])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedUrl = githubUrl.trim()

    if (!normalizedUrl) {
      setSubmitError(
        language === 'en'
          ? 'Enter the GitHub repository link.'
          : 'Podaj link do repozytorium na GitHubie.',
      )
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)
    setSuccessMessage(null)

    try {
      const saved = await upsertEntry(hackathonPublicId, category.public_id, {
        github_url: normalizedUrl,
      })
      setEntry(saved)
      setGithubUrl(saved.github_url)
      setSuccessMessage(t.submissionSaved)
    } catch (error) {
      setSubmitError(getSubmitEntryErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="grid gap-2">
      <h4 className="text-sm font-semibold">{t.yourEntry}</h4>
      {entryError && <Alert variant="error">{entryError}</Alert>}
      {entry ? (
        <a
          className="break-all text-sm text-primary underline-offset-4 hover:underline"
          href={entry.github_url}
          target="_blank"
          rel="noreferrer"
        >
          {entry.github_url}
        </a>
      ) : (
        !entryError && <p className="text-sm text-muted-foreground">{t.noEntryYet}</p>
      )}
      {deadlinePassed && <Alert variant="error">{t.deadlinePassed}</Alert>}
      {entry?.evaluation && (
        <div className="grid gap-1">
          <strong className="text-sm">{t.yourEvaluation}</strong>
          <p className="text-sm">
            {t.points}: {entry.evaluation.score}
          </p>
          {entry.evaluation.feedback && (
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">
              {entry.evaluation.feedback}
            </p>
          )}
        </div>
      )}
      {deadlinePassed && entry && !entry.evaluation && (
        <p className="text-sm text-muted-foreground">{t.evaluationLocked}</p>
      )}
      <form className="grid gap-2 sm:max-w-md" onSubmit={handleSubmit} noValidate>
        <Label htmlFor={`entry-github-url-${category.public_id}`}>{t.githubUrl}</Label>
        <Input
          id={`entry-github-url-${category.public_id}`}
          value={githubUrl}
          maxLength={2000}
          disabled={deadlinePassed}
          onChange={(event) => setGithubUrl(event.target.value)}
        />
        <Button type="submit" variant="ghost" disabled={isSubmitting || deadlinePassed}>
          {isSubmitting ? t.saving : entry ? t.updateEntry : t.submitEntry}
        </Button>
      </form>
      {submitError && <Alert variant="error">{submitError}</Alert>}
      {successMessage && <Alert>{successMessage}</Alert>}
    </div>
  )
}

export function CompetitionParticipantPanel({ hackathonPublicId }: CompetitionParticipantPanelProps) {
  const { language, t } = useTranslation()
  const [categories, setCategories] = useState<CompetitionCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function loadCategories() {
      try {
        const data = await listCategories(hackathonPublicId, controller.signal)
        if (!controller.signal.aborted) setCategories(sortCategories(data))
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (!controller.signal.aborted) setLoadError(getCategoriesErrorMessage(error, language))
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadCategories()
    return () => controller.abort()
  }, [hackathonPublicId, language, requestVersion])

  const [now, setNow] = useState(0)

  useEffect(() => {
    setNow(Date.now())
  }, [])

  return (
    <section aria-labelledby="competition-participant-heading">
      <h2 id="competition-participant-heading" className="text-xl font-semibold tracking-tight">
        {t.competitionTitle}
      </h2>

      {isLoading && (
        <Spinner label={language === 'en' ? 'Loading categories…' : 'Ładowanie kategorii…'} />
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

      {!isLoading && !loadError && categories.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.competitionEmpty}</p>
      )}

      {!isLoading && !loadError && categories.length > 0 && (
        <ul className="mt-4 grid gap-4">
          {categories.map((category) => {
            const deadlineMs = Date.parse(category.submission_deadline)
            const remainingMs = deadlineMs - now
            const deadlinePassed = remainingMs <= 0

            return (
              <li key={category.public_id}>
                <Card className="grid gap-2 p-6">
                  <h3 className="text-lg font-semibold">
                    {resolveLocalizedText(language, category.name, category.name_en)}
                  </h3>
                  {resolveLocalizedText(language, category.description, category.description_en) && (
                    <p className="whitespace-pre-wrap text-muted-foreground">
                      {resolveLocalizedText(language, category.description, category.description_en)}
                    </p>
                  )}
                  <small className="text-xs text-muted-foreground">
                    {t.categoryDeadline}: {formatDateTime(category.submission_deadline, language)}
                  </small>
                  {!deadlinePassed && remainingMs <= REMAINING_HINT_MS && (
                    <small className="text-xs text-muted-foreground">
                      {t.timeLeft}: {formatRemaining(remainingMs, language)}
                    </small>
                  )}
                  {category.criteria.length > 0 && (
                    <div className="grid gap-2">
                      <strong className="text-sm">{t.criteriaTitle}</strong>
                      <ul className="list-disc space-y-1 pl-5">
                        {category.criteria.map((criterion, index) => (
                          <li key={`${criterion.name}-${index}`} className="text-sm">
                            {criterion.name} — {criterion.max_points} {t.maxPoints}
                            {criterion.description && (
                              <p className="text-sm text-muted-foreground">
                                {criterion.description}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <ParticipantEntryForm
                    hackathonPublicId={hackathonPublicId}
                    category={category}
                    deadlinePassed={deadlinePassed}
                  />
                  {category.voting_enabled && (
                    <CategoryVotingSection
                      hackathonPublicId={hackathonPublicId}
                      category={category}
                    />
                  )}
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
