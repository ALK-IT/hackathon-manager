import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Label, Spinner, Textarea } from '../../../components/ui'
import { FormField } from '../../auth/components/FormField'
import {
  createCategory,
  deleteCategory,
  listCategories,
  listEntries,
  updateCategory,
} from '../api/competitionApi'
import type {
  CompetitionCategory,
  CompetitionCriterionPayload,
  CompetitionEntry,
} from '../types'

interface FormCriterion {
  name: string
  description: string
  max_points: number
}
import { useTranslation } from '../../../i18n/useTranslation'
import {
  getCategoriesErrorMessage,
  getDeleteCategoryErrorMessage,
  getEntriesErrorMessage,
  getSaveCategoryErrorMessage,
} from '../utils/competitionMessages'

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

export function CompetitionManagerPanel({ hackathonPublicId }: CompetitionManagerPanelProps) {
  const { language, t } = useTranslation()
  const [categories, setCategories] = useState<CompetitionCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [submissionDeadline, setSubmissionDeadline] = useState('')
  const [criteria, setCriteria] = useState<FormCriterion[]>([])
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [expandedCriteriaId, setExpandedCriteriaId] = useState<string | null>(null)
  const [entriesVisible, setEntriesVisible] = useState<Record<string, boolean>>({})
  const [entriesByCategory, setEntriesByCategory] = useState<Record<string, CompetitionEntry[]>>({})
  const [entriesErrors, setEntriesErrors] = useState<Record<string, string | null>>({})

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
        submission_deadline: new Date(submissionDeadline).toISOString(),
        criteria: normalizedCriteria,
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
    setDescription('')
    setSubmissionDeadline('')
    setCriteria([])
    setEditingCategoryId(null)
  }

  function startEditing(category: CompetitionCategory) {
    setEditingCategoryId(category.public_id)
    setName(category.name)
    setDescription(category.description ?? '')
    setSubmissionDeadline(toLocalDateTime(category.submission_deadline))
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
                <Badge>
                  {t.criteriaTitle}: {category.criteria.length}
                </Badge>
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
                          </li>
                        ))}
                      </ul>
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
        <FormField
          id="category-name"
          label={t.categoryName}
          value={name}
          maxLength={200}
          required
          onChange={(event) => setName(event.target.value)}
        />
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
