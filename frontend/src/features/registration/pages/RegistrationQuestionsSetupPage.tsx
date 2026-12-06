import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Alert, Button, Card, Input, Label } from '../../../components/ui'
import { createRegistrationQuestions } from '../api/registrationApi'
import type { RegistrationQuestionPayload } from '../types'
import { getSaveQuestionsErrorMessage } from '../utils/registrationMessages'
import { useTranslation } from '../../../i18n/useTranslation'

const MAX_QUESTIONS = 50

interface EditableQuestion extends RegistrationQuestionPayload {
  localId: string
}

function createEditableQuestion(): EditableQuestion {
  return { localId: crypto.randomUUID(), content: '', is_required: true }
}

export function RegistrationQuestionsSetupPage() {
  const { language, t } = useTranslation()
  const { hackathonPublicId } = useParams()
  const navigate = useNavigate()
  const [questions, setQuestions] = useState<EditableQuestion[]>(() => [createEditableQuestion()])
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function updateQuestion(localId: string, patch: Partial<RegistrationQuestionPayload>) {
    setQuestions((current) =>
      current.map((question) =>
        question.localId === localId ? { ...question, ...patch } : question,
      ),
    )
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const normalized = questions.map((question) => ({
      content: question.content.trim(),
      is_required: question.is_required,
    }))
    if (!hackathonPublicId || normalized.some((question) => !question.content)) {
      setError(t.completeEveryQuestion)
      return
    }

    setError(null)
    setIsSubmitting(true)
    try {
      await createRegistrationQuestions(hackathonPublicId, normalized)
      navigate(`/hackathons/${hackathonPublicId}`, { replace: true })
    } catch (requestError) {
      setError(getSaveQuestionsErrorMessage(requestError, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <Card className="grid gap-6 p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">{t.registrationQuestions}</h1>
        {error && <Alert variant="error">{error}</Alert>}
        <form className="grid gap-4" onSubmit={handleSubmit}>
          {questions.map((question, index) => (
            <fieldset className="grid gap-3 rounded-lg border border-border p-4" key={question.localId}>
              <Label htmlFor={`question-${index}`}>{t.question} {index + 1}</Label>
              <Input
                id={`question-${index}`}
                value={question.content}
                maxLength={500}
                onChange={(event) =>
                  updateQuestion(question.localId, { content: event.target.value })
                }
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={question.is_required}
                  onChange={(event) =>
                    updateQuestion(question.localId, { is_required: event.target.checked })
                  }
                />{' '}
                {t.required}
              </label>
              {questions.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`${t.removeQuestion} ${index + 1}`}
                  onClick={() =>
                    setQuestions((current) =>
                      current.filter((item) => item.localId !== question.localId),
                    )
                  }
                >
                  {t.removeQuestion}
                </Button>
              )}
            </fieldset>
          ))}
          <Button
            type="button"
            variant="ghost"
            disabled={questions.length >= MAX_QUESTIONS}
            onClick={() => setQuestions((current) => [...current, createEditableQuestion()])}
          >
            {t.addQuestion}
          </Button>
          {questions.length >= MAX_QUESTIONS && (
            <p role="status" className="text-sm text-muted-foreground">{t.maxQuestions}</p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t.saving : t.saveQuestions}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => navigate(`/hackathons/${hackathonPublicId}`)}
            >
              {t.skip}
            </Button>
          </div>
        </form>
      </Card>
    </main>
  )
}
