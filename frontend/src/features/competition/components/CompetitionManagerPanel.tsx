import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Badge,
  Button,
  Label,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from '../../../components/ui'
import { FormField } from '../../auth/components/FormField'
import { LocalizedFieldTabs } from '../../../common/LocalizedFieldTabs'
import { hasEnTranslation } from '../../../common/localization'
import {
  createCategory,
  deleteCategory,
  evaluateEntry,
  getCategoryLeaderboard,
  listCategories,
  listEntries,
  updateCategory,
} from '../api/competitionApi'
import type {
  CompetitionCategory,
  CompetitionCriterionPayload,
  CompetitionEntry,
  CompetitionLeaderboardEntry,
} from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import {
  getCategoriesErrorMessage,
  getDeleteCategoryErrorMessage,
  getEntriesErrorMessage,
  getEvaluateEntryErrorMessage,
  getLeaderboardErrorMessage,
  getSaveCategoryErrorMessage,
} from '../utils/competitionMessages'

interface FormCriterion {
  name: string
  description: string
  max_points: number
}

interface CompetitionManagerPanelProps {
  hackathonPublicId: string
}

function toLocalDateTime(value: string): string {
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

function formatDateTime(value: string, language: 'pl' | 'en'): string {
  return new Date(value).toLocaleString(language === 'en' ? 'en-US' : 'pl-PL')
}

const emptyCriterion = (): FormCriterion => ({
  name: '',
  description: '',
  max_points: 10,
})

function sortCategories(categories: CompetitionCategory[]): CompetitionCategory[] {
  return [...categories].sort(
    (first, second) =>
      Date.parse(first.submission_deadline) - Date.parse(second.submission_deadline),
  )
}

interface EntryEvaluationFormProps {
  hackathonPublicId: string
  category: CompetitionCategory
  entry: CompetitionEntry
  onSaved: (entry: CompetitionEntry) => void
}

export function EntryEvaluationForm({
  hackathonPublicId,
  category,
  entry,
  onSaved,
}: EntryEvaluationFormProps) {
  const { language, t } = useTranslation()
  const [points, setPoints] = useState<number[]>(() =>
    category.criteria.map(
      (_, index) => entry.evaluation?.criterion_scores.find(
        (score) => score.criterion_index === index,
      )?.points ?? 0,
    ),
  )
  const [feedback, setFeedback] = useState(entry.evaluation?.feedback ?? '')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [now, setNow] = useState(0)

  useEffect(() => {
    setNow(Date.now())
  }, [])

  const deadlinePassed = now >= Date.parse(category.submission_deadline)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSaving(true)
    setError(null)
    setSuccessMessage(null)

    try {
      const evaluation = await evaluateEntry(hackathonPublicId, category.public_id, entry.public_id, {
        criterion_scores: points.map((criterionPoints, index) => ({
          criterion_index: index,
          points: criterionPoints,
        })),
        feedback: feedback.trim() || undefined,
      })
      onSaved({ ...entry, evaluation })
      setFeedback(evaluation.feedback ?? '')
      setSuccessMessage(
        language === 'en' ? 'Evaluation saved.' : 'Ocena została zapisana.',
      )
    } catch (cause) {
      setError(getEvaluateEntryErrorMessage(cause, language))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form className="mt-2 grid gap-2" onSubmit={handleSubmit} noValidate>
      <strong className="text-sm">{t.evaluationTitle}</strong>
      {!deadlinePassed && (
        <p className="text-xs text-muted-foreground">{t.evaluationLocked}</p>
      )}
      {entry.evaluation && (
        <small className="text-xs text-muted-foreground">
          {t.points}: {entry.evaluation.score}
        </small>
      )}
      {category.criteria.map((criterion, index) => (
        <div key={`${criterion.name}-${index}`} className="grid gap-1">
          <Label htmlFor={`evaluation-${entry.public_id}-${index}`}>
            {criterion.name} ({t.maxPoints}: {criterion.max_points})
          </Label>
          <input
            id={`evaluation-${entry.public_id}-${index}`}
            type="number"
            min={0}
            max={criterion.max_points}
            step={0.5}
            className="h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-base shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 sm:max-w-32"
            value={points[index] ?? 0}
            disabled={isSaving}
            onChange={(event) =>
              setPoints((current) =>
                current.map((value, pointIndex) =>
                  pointIndex === index ? Number(event.target.value) : value,
                ),
              )
            }
          />
        </div>
      ))}
      <div className="grid gap-1">
        <Label htmlFor={`evaluation-feedback-${entry.public_id}`}>
          {language === 'en' ? 'Feedback' : 'Komentarz'}
        </Label>
        <Textarea
          id={`evaluation-feedback-${entry.public_id}`}
          rows={2}
          maxLength={2000}
          value={feedback}
          disabled={isSaving}
          onChange={(event) => setFeedback(event.target.value)}
        />
      </div>
      <Button type="submit" variant="ghost" disabled={isSaving} className="justify-self-start">
        {isSaving ? t.saving : t.saveEvaluation}
      </Button>
      {error && <Alert variant="error">{error}</Alert>}
      {successMessage && <Alert>{successMessage}</Alert>}
    </form>
  )
}

export function CompetitionManagerPanel({ hackathonPublicId }: CompetitionManagerPanelProps) {
  const { language, t } = useTranslation()
  const [categories, setCategories] = useState<CompetitionCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [name, setName] = useState('')
  const [nameEn, setNameEn] = useState('')
  const [description, setDescription] = useState('')
  const [descriptionEn, setDescriptionEn] = useState('')
  const [submissionDeadline, setSubmissionDeadline] = useState('')
  const [resultsVisible, setResultsVisible] = useState(false)
  const [criteria, setCriteria] = useState<FormCriterion[]>([])
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [expandedCriteriaId, setExpandedCriteriaId] = useState<string | null>(null)
  const [entriesVisible, setEntriesVisible] = useState<Record<string, boolean>>({})
  const [entriesByCategory, setEntriesByCategory] = useState<Record<string, CompetitionEntry[]>>({})
  const [entriesErrors, setEntriesErrors] = useState<Record<string, string | null>>({})
  const [leaderboardsVisible, setLeaderboardsVisible] = useState<Record<string, boolean>>({})
  const [leaderboards, setLeaderboards] = useState<Record<string, CompetitionLeaderboardEntry[]>>({})
  const [leaderboardErrors, setLeaderboardErrors] = useState<Record<string, string | null>>({})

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedName = name.trim()
    const normalizedDescription = description.trim()

    if (!normalizedName || !submissionDeadline) {
      setSubmitError(
        language === 'en'
          ? 'Enter the category name and submission deadline.'
          : 'Uzupełnij nazwę kategorii i termin zgłoszeń.',
      )
      return
    }

    const normalizedCriteria: CompetitionCriterionPayload[] = criteria.map((criterion) => ({
      name: criterion.name.trim(),
      description: criterion.description.trim(),
      max_points: Number(criterion.max_points),
    }))
    if (normalizedCriteria.some((criterion) => !criterion.name ||
      !Number.isInteger(criterion.max_points) || criterion.max_points < 1 || criterion.max_points > 1000)) {
      setSubmitError(language === 'en'
        ? 'Each criterion needs a name and a point limit from 1 to 1000.'
        : 'Każde kryterium musi mieć nazwę i limit punktów od 1 do 1000.')
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)
    setSuccessMessage(null)

    try {
      const payload = {
        name: normalizedName,
        description: normalizedDescription || undefined,
        name_en: nameEn.trim() || undefined,
        description_en: descriptionEn.trim() || undefined,
        submission_deadline: new Date(submissionDeadline).toISOString(),
        criteria: normalizedCriteria,
        ...(editingCategoryId ? { results_visible: resultsVisible } : {}),
      }
      const category = editingCategoryId
        ? await updateCategory(hackathonPublicId, editingCategoryId, payload)
        : await createCategory(hackathonPublicId, payload)
      setCategories((current) => {
        const next = editingCategoryId
          ? current.map((item) => (item.public_id === editingCategoryId ? category : item))
          : [...current, category]
        return sortCategories(next)
      })
      resetForm()
      setSuccessMessage(
        editingCategoryId
          ? language === 'en'
            ? 'Category updated.'
            : 'Kategoria została zaktualizowana.'
          : language === 'en'
            ? 'Category added.'
            : 'Kategoria została dodana.',
      )
    } catch (error) {
      setSubmitError(getSaveCategoryErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  function resetForm() {
    setName('')
    setNameEn('')
    setDescription('')
    setDescriptionEn('')
    setSubmissionDeadline('')
    setResultsVisible(false)
    setCriteria([])
    setEditingCategoryId(null)
  }

  function startEditing(category: CompetitionCategory) {
    setEditingCategoryId(category.public_id)
    setName(category.name)
    setNameEn(category.name_en ?? '')
    setDescription(category.description ?? '')
    setDescriptionEn(category.description_en ?? '')
    setSubmissionDeadline(toLocalDateTime(category.submission_deadline))
    setResultsVisible(category.results_visible)
    setCriteria(category.criteria.map((criterion) => ({
      ...criterion,
      description: criterion.description ?? '',
    })))
    setSubmitError(null)
    setSuccessMessage(null)
  }

  function cancelEditing() {
    resetForm()
    setSubmitError(null)
  }

  function updateCriterion(index: number, update: Partial<FormCriterion>) {
    setCriteria((current) => current.map((criterion, criterionIndex) =>
      criterionIndex === index ? { ...criterion, ...update } : criterion))
  }

  async function handleToggleEntries(category: CompetitionCategory) {
    if (entriesVisible[category.public_id]) {
      setEntriesVisible((current) => ({ ...current, [category.public_id]: false }))
      return
    }

    setEntriesVisible((current) => ({ ...current, [category.public_id]: true }))
    setEntriesErrors((current) => ({ ...current, [category.public_id]: null }))
    if (entriesByCategory[category.public_id]) return

    try {
      const data = await listEntries(hackathonPublicId, category.public_id)
      setEntriesByCategory((current) => ({ ...current, [category.public_id]: data.items }))
    } catch (error) {
      setEntriesErrors((current) => ({
        ...current,
        [category.public_id]: getEntriesErrorMessage(error, language),
      }))
    }
  }

  async function handleToggleLeaderboard(category: CompetitionCategory) {
    if (leaderboardsVisible[category.public_id]) {
      setLeaderboardsVisible((current) => ({ ...current, [category.public_id]: false }))
      return
    }

    setLeaderboardsVisible((current) => ({ ...current, [category.public_id]: true }))
    setLeaderboardErrors((current) => ({ ...current, [category.public_id]: null }))
    if (leaderboards[category.public_id]) return

    try {
      const data = await getCategoryLeaderboard(hackathonPublicId, category.public_id)
      setLeaderboards((current) => ({ ...current, [category.public_id]: data.items }))
    } catch (error) {
      setLeaderboardErrors((current) => ({
        ...current,
        [category.public_id]: getLeaderboardErrorMessage(error, language),
      }))
    }
  }

  function handleEntrySaved(category: CompetitionCategory, savedEntry: CompetitionEntry) {
    setEntriesByCategory((current) => ({
      ...current,
      [category.public_id]: (current[category.public_id] ?? []).map((entry) =>
        entry.public_id === savedEntry.public_id ? savedEntry : entry,
      ),
    }))
  }

  async function handleDelete(category: CompetitionCategory) {
    if (!window.confirm(t.confirmDeleteCategory)) return

    setSubmitError(null)
    setSuccessMessage(null)

    try {
      await deleteCategory(hackathonPublicId, category.public_id)
      setCategories((current) =>
        current.filter((item) => item.public_id !== category.public_id),
      )
      if (editingCategoryId === category.public_id) cancelEditing()
    } catch (error) {
      setSubmitError(getDeleteCategoryErrorMessage(error, language))
    }
  }

  return (
    <section aria-labelledby="competition-manager-heading">
      <h2 id="competition-manager-heading" className="text-xl font-semibold tracking-tight">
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

      {categories.length > 0 && (
        <ul className="mt-4 grid gap-4">
          {categories.map((category) => (
            <li key={category.public_id} className="grid gap-2 rounded-lg border border-border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <strong>{category.name}</strong>
                {!hasEnTranslation(category.name, category.name_en) && (
                  <Badge variant="warning">{t.missingEnTranslation}</Badge>
                )}
                <Badge>
                  {t.criteriaTitle}: {category.criteria.length}
                </Badge>
                {category.results_visible && <Badge>{t.resultsVisible}</Badge>}
              </div>
              {category.description && (
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                  {category.description}
                </p>
              )}
              <small className="text-xs text-muted-foreground">
                {t.categoryDeadline}: {formatDateTime(category.submission_deadline, language)}
              </small>
              {expandedCriteriaId === category.public_id && category.criteria.length > 0 && (
                <div className="grid gap-2">
                  <strong className="text-sm">{t.criteriaTitle}</strong>
                  <ul className="list-disc space-y-1 pl-5">
                    {category.criteria.map((criterion, index) => (
                      <li key={`${criterion.name}-${index}`} className="text-sm">
                        {criterion.name} — {criterion.max_points} {t.maxPoints}
                        {criterion.description && (
                          <p className="text-sm text-muted-foreground">{criterion.description}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {entriesVisible[category.public_id] && (
                <div className="grid gap-2">
                  <strong className="text-sm">{t.entriesTitle}</strong>
                  {entriesErrors[category.public_id] && (
                    <Alert variant="error">{entriesErrors[category.public_id]}</Alert>
                  )}
                  {entriesByCategory[category.public_id] &&
                    entriesByCategory[category.public_id].length === 0 && (
                      <p className="text-sm text-muted-foreground">{t.noEntries}</p>
                    )}
                  {entriesByCategory[category.public_id] &&
                    entriesByCategory[category.public_id].length > 0 && (
                      <ul className="grid gap-2">
                        {entriesByCategory[category.public_id].map((entry) => (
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
                            {entry.submitted_by && (
                              <span className="text-muted-foreground">
                                {entry.submitted_by.name}
                              </span>
                            )}
                            {category.criteria.length > 0 && (
                              <EntryEvaluationForm
                                hackathonPublicId={hackathonPublicId}
                                category={category}
                                entry={entry}
                                onSaved={(savedEntry) =>
                                  handleEntrySaved(category, savedEntry)
                                }
                              />
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                </div>
              )}
              {leaderboardsVisible[category.public_id] && (
                <div className="grid gap-2">
                  <strong className="text-sm">{t.leaderboardTitle}</strong>
                  {leaderboardErrors[category.public_id] && (
                    <Alert variant="error">{leaderboardErrors[category.public_id]}</Alert>
                  )}
                  {leaderboards[category.public_id] &&
                    leaderboards[category.public_id].length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        {language === 'en' ? 'No ranked teams yet.' : 'Brak drużyn w rankingu.'}
                      </p>
                    )}
                  {leaderboards[category.public_id] &&
                    leaderboards[category.public_id].length > 0 && (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>#</TableHead>
                            <TableHead>{language === 'en' ? 'Team' : 'Drużyna'}</TableHead>
                            <TableHead className="text-right">{t.points}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {leaderboards[category.public_id].map((item) => (
                            <TableRow key={item.team_public_id}>
                              <TableCell>{item.rank}</TableCell>
                              <TableCell>{item.team_name}</TableCell>
                              <TableCell className="text-right">{item.total_score}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    setExpandedCriteriaId((current) =>
                      current === category.public_id ? null : category.public_id,
                    )
                  }
                >
                  {t.criteriaTitle}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void handleToggleEntries(category)}
                >
                  {entriesVisible[category.public_id] ? t.hideEntries : t.showEntries}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void handleToggleLeaderboard(category)}
                >
                  {t.showLeaderboard}
                </Button>
                <Button type="button" variant="ghost" onClick={() => startEditing(category)}>
                  {t.editCategory}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => void handleDelete(category)}
                >
                  {t.deleteCategory}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="mt-6 grid gap-4" onSubmit={handleSubmit} noValidate>
        <h3 className="text-lg font-semibold">
          {editingCategoryId ? t.editCategory : t.addCategory}
        </h3>
        <LocalizedFieldTabs
          pl={
            <FormField
              id="category-name"
              label={t.categoryName}
              value={name}
              maxLength={200}
              required
              onChange={(event) => setName(event.target.value)}
            />
          }
          en={
            <FormField
              id="category-name-en"
              label={`${t.categoryName} (EN)`}
              value={nameEn}
              maxLength={200}
              onChange={(event) => setNameEn(event.target.value)}
            />
          }
        />
        <LocalizedFieldTabs
          pl={
            <div className="grid gap-2">
              <Label htmlFor="category-description">{t.categoryDescription}</Label>
              <Textarea
                id="category-description"
                value={description}
                maxLength={10_000}
                rows={4}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
          }
          en={
            <div className="grid gap-2">
              <Label htmlFor="category-description-en">
                {`${t.categoryDescription} (EN)`}
              </Label>
              <Textarea
                id="category-description-en"
                value={descriptionEn}
                maxLength={10_000}
                rows={4}
                onChange={(event) => setDescriptionEn(event.target.value)}
              />
            </div>
          }
        />
        <FormField
          id="category-deadline"
          label={t.categoryDeadline}
          type="datetime-local"
          value={submissionDeadline}
          required
          onChange={(event) => setSubmissionDeadline(event.target.value)}
        />
        <p className="text-sm text-muted-foreground">
          {language === 'en'
            ? 'Categories are visible to accepted participants from their visibility date (by default, from creation).'
            : 'Kategorie są widoczne dla zaakceptowanych uczestników od daty widoczności (domyślnie od utworzenia).'}
        </p>
        <div className="flex items-center gap-2">
          <input
            id="category-results-visible"
            type="checkbox"
            className="size-4 rounded border border-input accent-primary"
            checked={resultsVisible}
            onChange={(event) => setResultsVisible(event.target.checked)}
          />
          <Label htmlFor="category-results-visible">{t.resultsVisible}</Label>
        </div>
        <fieldset className="grid gap-4 rounded-lg border border-border p-4">
          <legend className="px-1 text-sm font-medium">{t.criteriaTitle}</legend>
          {criteria.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {language === 'en'
                ? 'No criteria yet. You can add them below.'
                : 'Brak kryteriów. Możesz dodać je poniżej.'}
            </p>
          )}
          {criteria.map((criterion, index) => (
            <div
              className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-[minmax(180px,1fr)_minmax(140px,180px)]"
              key={index}
            >
              <FormField
                id={`category-criterion-name-${index}`}
                label={language === 'en' ? 'Criterion name' : 'Nazwa kryterium'}
                value={criterion.name}
                maxLength={200}
                required
                onChange={(event) => updateCriterion(index, { name: event.target.value })}
              />
              <FormField
                id={`category-criterion-points-${index}`}
                label={t.maxPoints}
                type="number"
                min={1}
                max={1000}
                value={criterion.max_points}
                required
                onChange={(event) => updateCriterion(index, { max_points: Number(event.target.value) })}
              />
              <div className="grid gap-2">
                <Label htmlFor={`category-criterion-description-${index}`}>
                  {language === 'en' ? 'Criterion description' : 'Opis kryterium'}
                </Label>
                <Textarea
                  id={`category-criterion-description-${index}`}
                  rows={2}
                  maxLength={2000}
                  value={criterion.description}
                  onChange={(event) => updateCriterion(index, { description: event.target.value })}
                />
              </div>
              <Button
                type="button"
                variant="danger"
                onClick={() =>
                  setCriteria((current) =>
                    current.filter((_, criterionIndex) => criterionIndex !== index),
                  )
                }
              >
                {t.removeCriterion}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="ghost"
            disabled={criteria.length >= 20}
            onClick={() => setCriteria((current) => [...current, emptyCriterion()])}
          >
            {t.addCriterion}
          </Button>
        </fieldset>
        {submitError && <Alert variant="error">{submitError}</Alert>}
        {successMessage && <Alert>{successMessage}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="ghost" disabled={isSubmitting}>
            {isSubmitting ? t.saving : editingCategoryId ? t.saveCategory : t.addCategory}
          </Button>
          {editingCategoryId && (
            <Button type="button" variant="ghost" onClick={cancelEditing}>
              {t.cancel}
            </Button>
          )}
        </div>
      </form>
    </section>
  )
}
