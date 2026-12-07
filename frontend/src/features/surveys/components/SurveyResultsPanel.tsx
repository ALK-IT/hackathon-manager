import { useEffect, useState } from 'react'
import { Alert, Card, Spinner } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import type { SurveyResults } from '../types'
import { getSurveyResults } from '../api/surveysApi'

interface SurveyResultsPanelProps {
  surveyPublicId: string
}

export function SurveyResultsPanel({ surveyPublicId }: SurveyResultsPanelProps) {
  const { language, t } = useTranslation()
  const [results, setResults] = useState<SurveyResults | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function loadResults() {
      try {
        const data = await getSurveyResults(surveyPublicId, controller.signal)
        if (!controller.signal.aborted) setResults(data)
      } catch {
        if (!controller.signal.aborted) setLoadError(t.surveyResultsError)
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadResults()
    return () => controller.abort()
  }, [surveyPublicId, language, t.surveyResultsError])

  return (
    <div className="grid gap-3">
      {isLoading && <Spinner label={t.surveyResults} />}
      {loadError && <Alert variant="error">{loadError}</Alert>}
      {results && (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">
            {t.surveyResponsesCount}: {results.responses_count}
          </p>
          {results.questions.map((question, index) => {
            const maxCount = question.distribution
              ? Math.max(1, ...Object.values(question.distribution))
              : 1
            return (
              <Card key={index} className="grid gap-2 p-4">
                <h4 className="text-sm font-semibold">{question.question}</h4>
                {question.type === 'scale_1_5' ? (
                  <div className="grid gap-2">
                    {question.average !== null && (
                      <p className="text-sm text-muted-foreground">
                        {t.surveyAverage}:{' '}
                        {question.average.toLocaleString(
                          language === 'en' ? 'en-US' : 'pl-PL',
                          { minimumFractionDigits: 1, maximumFractionDigits: 2 },
                        )}
                      </p>
                    )}
                    {question.distribution && (
                      <ul className="grid gap-1.5">
                        {(['1', '2', '3', '4', '5'] as const).map((value) => {
                          const count = question.distribution?.[value] ?? 0
                          return (
                            <li
                              key={value}
                              className="grid grid-cols-[1.5rem_1fr_2.5rem] items-center gap-2"
                            >
                              <span className="text-xs text-muted-foreground">{value}</span>
                              <div
                                className="h-3 rounded bg-primary/80"
                                role="img"
                                aria-label={`${value}: ${count}`}
                                style={{
                                  width: `${Math.round((count / maxCount) * 100)}%`,
                                }}
                              />
                              <span className="text-xs font-medium">{count}</span>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-1">
                    {question.texts && question.texts.length > 0 ? (
                      question.texts.map((text, textIndex) => (
                        <p
                          key={textIndex}
                          className="whitespace-pre-wrap rounded-md border border-border p-2 text-sm"
                        >
                          {text}
                        </p>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {t.surveyNoTextAnswers}
                      </p>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
