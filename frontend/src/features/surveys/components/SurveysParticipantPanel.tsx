import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Spinner } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import type { Survey } from '../types'
import { listMySurveys } from '../api/surveysApi'
import { SurveyFillForm } from './SurveyFillForm'

export function SurveysParticipantPanel() {
  const { language, t } = useTranslation()
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [submittedId, setSubmittedId] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function loadSurveys() {
      try {
        const data = await listMySurveys(controller.signal)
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
  }, [language, requestVersion, t.surveysLoadError])

  function handleAnswered(surveyPublicId: string) {
    setSubmittedId(surveyPublicId)
    setSurveys((current) =>
      current.map((survey) =>
        survey.public_id === surveyPublicId
          ? { ...survey, answered: true }
          : survey,
      ),
    )
  }

  return (
    <section aria-labelledby="surveys-participant-heading" className="grid gap-4">
      <h2 id="surveys-participant-heading" className="text-xl font-semibold tracking-tight">
        {t.surveysTitle}
      </h2>

      {submittedId && <Alert variant="success">{t.surveySubmitted}</Alert>}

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
            <li key={survey.public_id} className="grid gap-3">
              {survey.answered ? (
                <div className="flex flex-wrap items-center gap-2 rounded-md border border-border p-3">
                  <strong className="text-sm font-semibold">{survey.title}</strong>
                  <Badge variant="success">{t.surveyFilled}</Badge>
                </div>
              ) : (
                <SurveyFillForm survey={survey} onAnswered={handleAnswered} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
