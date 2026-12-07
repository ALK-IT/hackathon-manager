import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Label,
  Select,
  Spinner,
  Switch,
  Textarea,
} from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import { ApiError } from '../../../lib/api/client'
import type { Survey, SurveyQuestionType } from '../types'
import {
  createSurvey,
  deleteSurvey,
  listHackathonSurveys,
  updateSurvey,
} from '../api/surveysApi'
import { SurveyResultsPanel } from './SurveyResultsPanel'

interface SurveysManagerPanelProps {
  hackathonPublicId: string
}

interface QuestionDraft {
  question: string
  type: SurveyQuestionType
  required: boolean
}

export function SurveysManagerPanel({ hackathonPublicId }: SurveysManagerPanelProps) {
  const { language, t } = useTranslation()
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [actionError, setActionError] = useState<string | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [createTitle, setCreateTitle] = useState('')
  const [createDescription, setCreateDescription] = useState('')
  const [createQuestions, setCreateQuestions] = useState<QuestionDraft[]>([
    { question: '', type: 'scale_1_5', required: true },
  ])
  const [createError, setCreateError] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [busySurveyId, setBusySurveyId] = useState<string | null>(null)
  const [resultsSurveyId, setResultsSurveyId] = useState<string | null>(null)
  const [deleteSurveyId, setDeleteSurveyId] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function loadSurveys() {
      try {
        const data = await listHackathonSurveys(hackathonPublicId, controller.signal)
        if (!controller.signal.aborted) setSurveys(data.items)
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (!controller.signal.aborted) setLoadError(t.surveysLoadError)
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadSurveys()
    return () => controller.abort()
  }, [hackathonPublicId, requestVersion, t.surveysLoadError])

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (createQuestions.length === 0) {
      setCreateError(t.surveyQuestionsRequired)
      return
    }
    setIsCreating(true)
    setCreateError(null)
    try {
      await createSurvey(hackathonPublicId, {
        title: createTitle,
        description: createDescription,
        questions: createQuestions.map((draft) => ({
          question: draft.question,
          type: draft.type,
          required: draft.required,
        })),
        is_open: true,
      })
      setIsCreateOpen(false)
      setCreateTitle('')
      setCreateDescription('')
      setCreateQuestions([{ question: '', type: 'scale_1_5', required: true }])
      setRequestVersion((value) => value + 1)
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setCreateError(t.surveyQuestionsRequired)
      } else {
        setCreateError(t.surveysLoadError)
      }
    } finally {
      setIsCreating(false)
    }
  }

  async function handleToggleOpen(survey: Survey, isOpen: boolean) {
    setBusySurveyId(survey.public_id)
    setActionError(null)
    try {
      await updateSurvey(survey.public_id, { is_open: isOpen })
      setSurveys((current) =>
        current.map((item) =>
          item.public_id === survey.public_id ? { ...item, is_open: isOpen } : item,
        ),
      )
    } catch {
      setActionError(t.surveysLoadError)
    } finally {
      setBusySurveyId(null)
    }
  }

  async function handleDelete(surveyPublicId: string) {
    setBusySurveyId(surveyPublicId)
    setActionError(null)
    try {
      await deleteSurvey(surveyPublicId)
      setSurveys((current) =>
        current.filter((item) => item.public_id !== surveyPublicId),
      )
      if (resultsSurveyId === surveyPublicId) setResultsSurveyId(null)
    } catch {
      setActionError(t.surveysLoadError)
    } finally {
      setDeleteSurveyId(null)
      setBusySurveyId(null)
    }
  }

  return (
    <section aria-labelledby="surveys-manager-heading" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="surveys-manager-heading" className="text-xl font-semibold tracking-tight">
          {t.surveysTitle}
        </h2>
        <Button type="button" onClick={() => setIsCreateOpen(true)}>
          {t.createSurvey}
        </Button>
      </div>

      {actionError && <Alert variant="error">{actionError}</Alert>}

      {isLoading && (
        <Spinner label={language === 'en' ? 'Loading surveys…' : 'Ładowanie ankiet…'} />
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

      {!isLoading && !loadError && surveys.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.surveysEmpty}</p>
      )}

      {!isLoading && !loadError && surveys.length > 0 && (
        <ul className="grid gap-4">
          {surveys.map((survey) => (
            <li key={survey.public_id}>
              <Card className="grid gap-3 p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{survey.title}</strong>
                  {survey.is_open ? (
                    <Badge variant="success">{t.surveyOpenLabel}</Badge>
                  ) : (
                    <Badge variant="warning">{t.surveyClosedBadge}</Badge>
                  )}
                  <Badge>
                    {t.surveyResponses}: {survey.responses_count}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Switch
                      aria-label={`${t.surveyOpenLabel}: ${survey.title}`}
                      checked={survey.is_open}
                      disabled={busySurveyId === survey.public_id}
                      onCheckedChange={(checked) => void handleToggleOpen(survey, checked)}
                    />
                    <span className="text-sm text-muted-foreground">{t.surveyOpenLabel}</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setResultsSurveyId(
                        resultsSurveyId === survey.public_id ? null : survey.public_id,
                      )
                    }
                  >
                    {t.surveyResults}
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={busySurveyId === survey.public_id}
                    onClick={() => setDeleteSurveyId(survey.public_id)}
                  >
                    {t.surveyDelete}
                  </Button>
                </div>
                {deleteSurveyId === survey.public_id && (
                  <Alert variant="warning">
                    <div className="grid gap-2">
                      <span>{t.confirmDeleteSurvey}</span>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="danger"
                          disabled={busySurveyId === survey.public_id}
                          onClick={() => void handleDelete(survey.public_id)}
                        >
                          {t.surveyDelete}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => setDeleteSurveyId(null)}
                        >
                          {t.cancel}
                        </Button>
                      </div>
                    </div>
                  </Alert>
                )}
                {resultsSurveyId === survey.public_id && (
                  <SurveyResultsPanel surveyPublicId={survey.public_id} />
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.createSurvey}
            className="grid w-full max-w-lg gap-4 overflow-y-auto rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <h3 className="text-lg font-semibold">{t.createSurvey}</h3>
            <form className="grid gap-4" onSubmit={handleCreate} noValidate>
              <div className="grid gap-2">
                <Label htmlFor="survey-title">{t.articleTitle}</Label>
                <Input
                  id="survey-title"
                  value={createTitle}
                  maxLength={200}
                  required
                  onChange={(event) => setCreateTitle(event.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="survey-description">{t.articleContent}</Label>
                <Textarea
                  id="survey-description"
                  value={createDescription}
                  maxLength={5000}
                  rows={3}
                  onChange={(event) => setCreateDescription(event.target.value)}
                />
              </div>
              <div className="grid gap-3">
                {createQuestions.map((draft, index) => (
                  <div key={index} className="grid gap-2 rounded-md border border-border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor={`survey-question-${index}`}>
                        {t.question} {index + 1}
                      </Label>
                      {createQuestions.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-8 px-2 text-xs"
                          onClick={() =>
                            setCreateQuestions((current) =>
                              current.filter((_, position) => position !== index),
                            )
                          }
                        >
                          {t.removeQuestion}
                        </Button>
                      )}
                    </div>
                    <Input
                      id={`survey-question-${index}`}
                      value={draft.question}
                      maxLength={500}
                      required
                      onChange={(event) =>
                        setCreateQuestions((current) =>
                          current.map((item, position) =>
                            position === index
                              ? { ...item, question: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <Label
                        htmlFor={`survey-question-type-${index}`}
                        className="text-xs"
                      >
                        {t.surveyQuestionType}
                      </Label>
                      <Select
                        id={`survey-question-type-${index}`}
                        value={draft.type}
                        onChange={(event) =>
                          setCreateQuestions((current) =>
                            current.map((item, position) =>
                              position === index
                                ? { ...item, type: event.target.value as SurveyQuestionType }
                                : item,
                            ),
                          )
                        }
                      >
                        <option value="scale_1_5">{t.surveyTypeScale}</option>
                        <option value="text">{t.surveyTypeText}</option>
                      </Select>
                      <label className="flex items-center gap-1.5 text-sm">
                        <input
                          type="checkbox"
                          aria-label={`${t.required} (${t.question} ${index + 1})`}
                          checked={draft.required}
                          onChange={(event) =>
                            setCreateQuestions((current) =>
                              current.map((item, position) =>
                                position === index
                                  ? { ...item, required: event.target.checked }
                                  : item,
                              ),
                            )
                          }
                        />
                        {t.required}
                      </label>
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  disabled={createQuestions.length >= 20}
                  onClick={() =>
                    setCreateQuestions((current) => [
                      ...current,
                      { question: '', type: 'scale_1_5', required: true },
                    ])
                  }
                >
                  {t.addQuestion}
                </Button>
              </div>
              {createError && <Alert variant="error">{createError}</Alert>}
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsCreateOpen(false)}
                >
                  {t.cancel}
                </Button>
                <Button type="submit" disabled={isCreating}>
                  {isCreating ? t.saving : t.saveSurvey}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
