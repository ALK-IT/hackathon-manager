import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert, Button, Card, Input, Label } from '../../../components/ui'
import { createHackathon } from '../api/hackathonsApi'
import { HackathonForm, type NormalizedHackathonValues } from '../components/HackathonForm'
import { getCreateHackathonErrorMessage } from '../utils/hackathonMessages'
import { useTranslation } from '../../../i18n/useTranslation'

const initialValues = {
  name: '',
  description: '',
  startDate: '',
  endDate: '',
  registrationOpensAt: '',
  registrationDeadline: '',
  capacity: '',
  maxTeamSize: '4',
}

interface EditableQuestion {
  localId: string
  content: string
  is_required: boolean
}

function createQuestion(): EditableQuestion {
  return { localId: crypto.randomUUID(), content: '', is_required: true }
}

export function CreateHackathonPage() {
  const { language, t } = useTranslation()
  const navigate = useNavigate()
  const [questions, setQuestions] = useState<EditableQuestion[]>(() => [createQuestion()])
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(values: NormalizedHackathonValues) {
    const normalizedQuestions = questions.map(({ content, is_required }) => ({
      content: content.trim(),
      is_required,
    }))
    if (normalizedQuestions.some(({ content }) => !content)) {
      setSubmitError('Uzupełnij treść każdego pytania.')
      return
    }

    setSubmitError(null)
    setIsSubmitting(true)

    try {
      const { registration_deadline, capacity, ...requiredValues } = values
      const hackathon = await createHackathon({
        ...requiredValues,
        ...(registration_deadline && { registration_deadline }),
        ...(capacity !== null && { capacity }),
        questions: normalizedQuestions,
      })
      navigate(`/hackathons/${hackathon.public_id}`, { replace: true })
    } catch (error) {
      setSubmitError(getCreateHackathonErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <Card className="p-6">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">{t.createHackathon}</h1>
        {submitError && <div className="mb-4"><Alert variant="error">{submitError}</Alert></div>}
        <HackathonForm
          initialValues={initialValues}
          isSubmitting={isSubmitting}
          submitLabel={t.createHackathon}
          submittingLabel={t.creating}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/hackathons')}
        >
          <section className="grid gap-4" aria-labelledby="create-questions-heading">
            <h2 id="create-questions-heading" className="text-lg font-semibold">Pytania rejestracyjne</h2>
            {questions.map((question, index) => (
              <fieldset className="grid gap-4 rounded-lg border border-border p-4" key={question.localId}>
                <Label htmlFor={`create-question-${question.localId}`}>
                  Pytanie {index + 1}
                </Label>
                <Input
                  id={`create-question-${question.localId}`}
                  value={question.content}
                  maxLength={500}
                  onChange={(event) =>
                    setQuestions((current) =>
                      current.map((item) =>
                        item.localId === question.localId
                          ? { ...item, content: event.target.value }
                          : item,
                      ),
                    )
                  }
                />
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={question.is_required}
                    onChange={(event) =>
                      setQuestions((current) =>
                        current.map((item) =>
                          item.localId === question.localId
                            ? { ...item, is_required: event.target.checked }
                            : item,
                        ),
                      )
                    }
                  />{' '}
                  Wymagane
                </label>
                {questions.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`Usuń pytanie ${index + 1}`}
                    onClick={() =>
                      setQuestions((current) =>
                        current.filter((item) => item.localId !== question.localId),
                      )
                    }
                  >
                    Usuń
                  </Button>
                )}
              </fieldset>
            ))}
            <Button
              type="button"
              variant="ghost"
              disabled={questions.length >= 50}
              onClick={() => setQuestions((current) => [...current, createQuestion()])}
            >
              Dodaj pytanie
            </Button>
            {questions.length >= 50 && (
              <p role="status" className="text-sm text-muted-foreground">Możesz dodać maksymalnie 50 pytań.</p>
            )}
          </section>
        </HackathonForm>
      </Card>
    </main>
  )
}
