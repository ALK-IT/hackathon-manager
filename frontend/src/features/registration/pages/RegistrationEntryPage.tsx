import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Alert,
  Button,
  Card,
  Label,
  Spinner,
  Textarea,
} from '../../../components/ui'
import { FormField } from '../../auth/components/FormField'
import { useTranslation } from '../../../i18n/useTranslation'
import {
  createRegistration,
  getMyRegistration,
  getRegistrationQuestions,
} from '../api/registrationApi'
import type {
  RegistrationQuestion,
  RegistrationResponse,
  TeamMode,
  TeamSelection,
} from '../types'
import {
  getQuestionsErrorMessage,
  getRegistrationErrorMessage,
  isRegistrationNotFoundError,
} from '../utils/registrationMessages'
import {
  hasRegistrationFormErrors,
  validateRegistrationForm,
  type RegistrationFormErrors,
} from '../utils/validation'

const emptyErrors: RegistrationFormErrors = { answers: {} }
export function RegistrationEntryPage() {
  const { language, t } = useTranslation()
  const registrationStatusLabels: Record<RegistrationResponse['status'], string> = { pending: t.pending, accepted: t.accepted, rejected: t.rejected }
  const navigate = useNavigate()
  const { hackathonPublicId } = useParams()
  const [questions, setQuestions] = useState<RegistrationQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [teamMode, setTeamMode] = useState<TeamMode>('none')
  const [teamName, setTeamName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [errors, setErrors] = useState<RegistrationFormErrors>(emptyErrors)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [registration, setRegistration] = useState<RegistrationResponse | null>(null)
  const [isExistingRegistration, setIsExistingRegistration] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadRegistrationEntry() {
      if (!hackathonPublicId) {
        setLoadError(language === 'en' ? 'Invalid hackathon address.' : 'Nieprawidłowy adres hackathonu.')
        setIsLoading(false)
        return
      }

      let shouldLoadQuestions = false

      try {
        const existingRegistration = await getMyRegistration(
          hackathonPublicId,
          controller.signal,
        )
        setRegistration(existingRegistration)
        setIsExistingRegistration(true)
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (isRegistrationNotFoundError(error)) {
          shouldLoadQuestions = true
        } else {
          setLoadError(language === 'en' ? 'Could not check your application. Try again.' : 'Nie udało się sprawdzić Twojego zgłoszenia. Spróbuj ponownie.')
        }
      }

      if (shouldLoadQuestions) {
        try {
          setQuestions(await getRegistrationQuestions(hackathonPublicId, controller.signal))
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') return
          setLoadError(getQuestionsErrorMessage(error, language))
        }
      }

      if (!controller.signal.aborted) setIsLoading(false)
    }

    void loadRegistrationEntry()
    return () => controller.abort()
  }, [hackathonPublicId, language])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!hackathonPublicId) return

    const validationErrors = validateRegistrationForm({
      questions,
      answers,
      teamMode,
      teamName,
      joinCode,
      language,
    })
    setErrors(validationErrors)
    if (hasRegistrationFormErrors(validationErrors)) return

    let team: TeamSelection | null = null
    if (teamMode === 'create') {
      team = { action: 'create', name: teamName.trim() }
    } else if (teamMode === 'join') {
      team = { action: 'join', join_code: joinCode.trim().toUpperCase() }
    }

    setSubmitError(null)
    setIsSubmitting(true)
    try {
      const result = await createRegistration(hackathonPublicId, {
        answers: questions.flatMap((question) => {
          const content = answers[question.public_id]?.trim()
          return content
            ? [{ question_public_id: question.public_id, content }]
            : []
        }),
        team,
      })
      setRegistration(result)
      setIsExistingRegistration(false)
    } catch (error) {
      setSubmitError(getRegistrationErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <Card className="grid gap-6 p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">{t.hackathonRegistration}</h1>

        {isLoading && <Spinner label={t.loadingForm} />}
        {loadError && <Alert variant="error">{loadError}</Alert>}

        {registration && (
          <div className="grid gap-4">
            <Alert>
              {isExistingRegistration
                ? t.existingApplication
                : t.applicationSent}{' '}
              {t.status}: {registrationStatusLabels[registration.status]}.
            </Alert>
            {registration.team && (
              <div>
                <p>{t.team}: {registration.team.name}</p>
                <p>
                  {t.joinCode}: <strong>{registration.team.join_code}</strong>
                </p>
              </div>
            )}
            {registration.status === 'accepted' && (
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  navigate(`/hackathons/${hackathonPublicId}/participant-area`)
                }
              >
                {t.enterHackathonButton}
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={() => navigate('/hackathons')}>
              {t.backToList}
            </Button>
          </div>
        )}

        {!isLoading && !loadError && !registration && (
          <form className="grid gap-6" onSubmit={handleSubmit} noValidate>
            <section className="grid gap-4" aria-labelledby="questions-heading">
              <h2 id="questions-heading" className="text-lg font-semibold">{t.questions}</h2>
              {questions.length === 0 && (
                <p className="text-sm text-muted-foreground">{t.noExtraQuestions}</p>
              )}
              {questions.map((question) => {
                const fieldId = `question-${question.public_id}`
                const error = errors.answers[question.public_id]
                const errorId = `${fieldId}-error`
                return (
                  <div className="grid gap-2" key={question.public_id}>
                    <Label htmlFor={fieldId}>
                      {question.content}
                      {!question.is_required && ` (${t.optional})`}
                    </Label>
                    <Textarea
                      id={fieldId}
                      rows={4}
                      maxLength={5000}
                      required={question.is_required}
                      value={answers[question.public_id] ?? ''}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? errorId : undefined}
                      onChange={(event) =>
                        setAnswers((current) => ({
                          ...current,
                          [question.public_id]: event.target.value,
                        }))
                      }
                    />
                    {error && (
                      <span id={errorId} className="text-sm text-destructive">
                        {error}
                      </span>
                    )}
                  </div>
                )
              })}
            </section>

            <fieldset className="grid gap-3">
              <legend className="text-lg font-semibold">{t.team}</legend>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="team-mode"
                  value="none"
                  checked={teamMode === 'none'}
                  onChange={() => setTeamMode('none')}
                />
                {t.noTeamOption}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="team-mode"
                  value="create"
                  checked={teamMode === 'create'}
                  onChange={() => setTeamMode('create')}
                />
                {t.createTeam}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="team-mode"
                  value="join"
                  checked={teamMode === 'join'}
                  onChange={() => setTeamMode('join')}
                />
                {t.joinTeam}
              </label>
            </fieldset>

            {teamMode === 'create' && (
              <FormField
                id="team-name"
                label={t.teamName}
                value={teamName}
                error={errors.teamName}
                maxLength={200}
                required
                onChange={(event) => setTeamName(event.target.value)}
              />
            )}

            {teamMode === 'join' && (
              <FormField
                id="team-join-code"
                label={t.teamCode}
                value={joinCode}
                error={errors.joinCode}
                minLength={8}
                maxLength={8}
                required
                onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
              />
            )}

            {submitError && <Alert variant="error">{submitError}</Alert>}

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? t.sending : t.submitApplication}
              </Button>
              <Button type="button" variant="ghost" onClick={() => navigate('/hackathons')}>
                {t.cancel}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </main>
  )
}
