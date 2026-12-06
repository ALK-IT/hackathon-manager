import { useEffect, useState } from 'react'
import { Alert, Badge, Spinner } from '../../../components/ui'
import {
  getCategoryLeaderboard,
  listEntries,
} from '../../competition/api/competitionApi'
import { EntryEvaluationForm } from '../../competition/components/CompetitionManagerPanel'
import type {
  CompetitionCategory,
  CompetitionEntry,
  CompetitionLeaderboardEntry,
} from '../../competition/types'
import { useTranslation } from '../../../i18n/useTranslation'
import { listMyCategories } from '../api/juryApi'
import { getMyCategoriesErrorMessage } from '../utils/juryMessages'
import { getEntriesErrorMessage, getLeaderboardErrorMessage } from '../../competition/utils/competitionMessages'

interface JurorMyCategoriesPanelProps {
  hackathonPublicId: string
}

interface CategoryData {
  entries: CompetitionEntry[]
  entriesError: string | null
  leaderboard: CompetitionLeaderboardEntry[] | null
  leaderboardError: string | null
}

export function JurorMyCategoriesPanel({ hackathonPublicId }: JurorMyCategoriesPanelProps) {
  const { language, t } = useTranslation()
  const [categories, setCategories] = useState<CompetitionCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isJuror, setIsJuror] = useState(false)
  const [dataByCategory, setDataByCategory] = useState<
    Record<string, CategoryData>
  >({})

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)
    setCategories([])
    setDataByCategory({})

    async function load() {
      try {
        const assigned = await listMyCategories(hackathonPublicId, controller.signal)
        if (controller.signal.aborted) return
        setIsJuror(true)
        setCategories(assigned)
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (controller.signal.aborted) return
        const message = getMyCategoriesErrorMessage(error, language)
        if (message === '') {
          setIsJuror(false)
          return
        }
        setLoadError(message)
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [hackathonPublicId, language])

  useEffect(() => {
    if (categories.length === 0) return
    const controller = new AbortController()

    async function loadCategoryData(category: CompetitionCategory) {
      const data: CategoryData = {
        entries: [],
        entriesError: null,
        leaderboard: null,
        leaderboardError: null,
      }
      try {
        const entryList = await listEntries(
          hackathonPublicId,
          category.public_id,
          controller.signal,
        )
        data.entries = entryList.items
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        data.entriesError = getEntriesErrorMessage(error, language)
      }
      try {
        const leaderboard = await getCategoryLeaderboard(
          hackathonPublicId,
          category.public_id,
          controller.signal,
        )
        data.leaderboard = leaderboard.items
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        data.leaderboardError = getLeaderboardErrorMessage(error, language)
      }
      if (!controller.signal.aborted) {
        setDataByCategory((current) => ({ ...current, [category.public_id]: data }))
      }
    }

    for (const category of categories) void loadCategoryData(category)
    return () => controller.abort()
  }, [hackathonPublicId, categories, language])

  if (isLoading) return <Spinner label={t.juryLoading} />

  if (loadError) return <Alert variant="error">{loadError}</Alert>

  if (!isJuror) {
    return (
      <p className="text-sm text-muted-foreground">{t.notAJuror}</p>
    )
  }

  return (
    <section aria-labelledby="juror-categories-heading" className="grid gap-4">
      <h2 id="juror-categories-heading" className="text-lg font-semibold tracking-tight">
        {t.myCategoriesTitle}
      </h2>
      {categories.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.juryNoCategories}</p>
      )}
      <ul className="grid gap-4">
        {categories.map((category) => {
          const data = dataByCategory[category.public_id]

          return (
            <li key={category.public_id} className="grid gap-2 rounded-lg border border-border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <strong>{category.name}</strong>
                <Badge>
                  {t.criteriaTitle}: {category.criteria.length}
                </Badge>
              </div>
              {category.description && (
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                  {category.description}
                </p>
              )}
              <strong className="text-sm">{t.entriesTitle}</strong>
              {data?.entriesError && <Alert variant="error">{data.entriesError}</Alert>}
              {data && data.entries.length === 0 && !data.entriesError && (
                <p className="text-sm text-muted-foreground">{t.noEntries}</p>
              )}
              {data && data.entries.length > 0 && (
                <ul className="grid gap-2">
                  {data.entries.map((entry) => (
                    <li
                      key={entry.public_id}
                      className="grid gap-1 rounded-md border border-border p-3 text-sm"
                    >
                      <strong>{entry.team.name}</strong>
                      <a
                        className="break-all text-primary underline-offset-4 hover:underline"
                        href={entry.github_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {entry.github_url}
                      </a>
                      {category.criteria.length > 0 && (
                        <EntryEvaluationForm
                          hackathonPublicId={hackathonPublicId}
                          category={category}
                          entry={entry}
                          onSaved={(savedEntry) =>
                            setDataByCategory((current) => ({
                              ...current,
                              [category.public_id]: {
                                ...current[category.public_id],
                                entries: (current[category.public_id]?.entries ?? []).map((item) =>
                                  item.public_id === savedEntry.public_id ? savedEntry : item,
                                ),
                              },
                            }))
                          }
                        />
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <strong className="text-sm">{t.leaderboardTitle}</strong>
              {data?.leaderboardError && <Alert variant="error">{data.leaderboardError}</Alert>}
              {data && data.leaderboard !== null && data.leaderboard.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {language === 'en' ? 'No ranked teams yet.' : 'Brak drużyn w rankingu.'}
                </p>
              )}
              {data && data.leaderboard !== null && data.leaderboard.length > 0 && (
                <ul className="grid gap-1 text-sm">
                  {data.leaderboard.map((row) => (
                    <li
                      key={row.team_public_id}
                      className="flex items-center justify-between rounded-md border border-border px-3 py-1.5"
                    >
                      <span>
                        #{row.rank} {row.team_name}
                      </span>
                      <Badge>{row.total_score}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
