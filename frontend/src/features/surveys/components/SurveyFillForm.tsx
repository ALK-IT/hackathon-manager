import { useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Card, Textarea } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import { ApiError } from '../../../lib/api/client'
import type { Survey } from '../types'
import { submitSurveyResponse } from '../api/surveysApi'

interface SurveyFillFormProps {
  survey: Survey
  onAnswered: (surveyPublicId: string) => void
}

export function SurveyFillForm({ survey, onAnswered }: SurveyFillFormProps) {
  const { t } = useTranslation()
  const [answers, setAnswers] = useState<string[]>(() =>
    survey.questions.map(() => ''),
  )
  const [missingIndexes, setMissingIndexes] = useState<number[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  function setAnswer(index: number, value: string) {
    setAnswers((current) =>
      current.map((answer, position) => (position === index ? value : answer)),
    )
    setMissingIndexes((current) => current.filter((position) => position !== index))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const missing = survey.questions
      .map((question, index) => (question.required && !answers[index].trim() ? index : -1))
      .filter((index) => index >= 0)
    if (missing.length > 0) {
      setMissingIndexes(missing)
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await submitSurveyResponse(survey.public_id, {
        answers: survey.questions.map((question, index) =>
          question.type === 'scale_1_5'
            ? { answer: Number(answers[index]) }
            : { answer: answers[index] },
        ),
      })
      onAnswered(survey.public_id)
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.errorCode === 'SURVEY_ALREADY_ANSWERED'
      ) {
        onAnswered(survey.public_id)
        return
      }
      if (error instanceof ApiError && error.errorCode === 'SURVEY_CLOSED') {
        setSubmitError(t.surveyClosedError)
      } else {
        setSubmitError(t.surveySubmitError)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="grid gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{survey.title}</h3>
        {!survey.is_open && <Badge variant="warning">{t.surveyClosedBadge}</Badge>}
      </div>
      {survey.description && (
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">
          {survey.description}
        </p>
      )}
      <form className="grid gap-5" onSubmit={handleSubmit} noValidate>
        {survey.questions.map((question, index) => (
          <fieldset key={index} className="grid gap-2">
            <legend className="text-sm font-medium">
              {question.question}
              {question.required && <span className="text-destructive"> *</span>}
            </legend>
            {question.type === 'scale_1_5' ? (
              <div className="flex flex-wrap items-center gap-3">
                {[1, 2, 3, 4, 5].map((value) => (
                  <label
                    key={value}
                    className="flex cursor-pointer items-center gap-1 text-sm"
                  >
                    <input
                      type="radio"
                      name={`survey-${survey.public_id}-question-${index}`}
                      value={value}
                      aria-label={`${question.question} (${value})`}
                      onChange={() => setAnswer(index, String(value))}
                    />
                    {value}
                  </label>
                ))}
              </div>
            ) : (
              <Textarea
                aria-label={question.question}
                value={answers[index]}
                maxLength={5000}
                rows={3}
                onChange={(event) => setAnswer(index, event.target.value)}
              />
            )}
            {missingIndexes.includes(index) && (
              <p className="text-sm text-destructive">{t.surveyAnswerRequired}</p>
            )}
          </fieldset>
        ))}
        {submitError && <Alert variant="error">{submitError}</Alert>}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t.sending : t.surveySubmit}
        </Button>
      </form>
    </Card>
  )
}
