import { useEffect, useState } from 'react'
import { Alert, Button, Card, Spinner } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import { resolveLocalizedText } from '../../../common/localization'
import type { CompetitionCategory } from '../types'
import { listCategories } from '../api/competitionApi'

interface PublicCategoriesListProps {
  hackathonPublicId: string
}

export function PublicCategoriesList({ hackathonPublicId }: PublicCategoriesListProps) {
  const { language, t } = useTranslation()
  const [categories, setCategories] = useState<CompetitionCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function loadCategories() {
      try {
        const data = await listCategories(hackathonPublicId, controller.signal)
        if (!controller.signal.aborted) setCategories(data)
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (!controller.signal.aborted)
          setLoadError(t.publicCategoriesLoadError)
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadCategories()
    return () => controller.abort()
  }, [hackathonPublicId, language, requestVersion, t.publicCategoriesLoadError])

  return (
    <section aria-labelledby="public-categories-heading" className="grid gap-4">
      <h2 id="public-categories-heading" className="text-xl font-semibold tracking-tight">
        {t.publicCategoriesTitle}
      </h2>

      {isLoading && (
        <Spinner
          label={language === 'en' ? 'Loading categories…' : 'Ładowanie kategorii…'}
        />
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
        <p className="text-sm text-muted-foreground">{t.publicCategoriesEmpty}</p>
      )}

      {!isLoading && !loadError && categories.length > 0 && (
        <ul className="grid gap-3">
          {categories.map((category) => {
            const name = resolveLocalizedText(
              language,
              category.name,
              category.name_en,
            )
            const description = resolveLocalizedText(
              language,
              category.description ?? '',
              category.description_en,
            )
            return (
              <li key={category.public_id}>
                <Card className="grid gap-2 p-6">
                  <h3 className="text-lg font-semibold">{name}</h3>
                  {description && (
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                      {description}
                    </p>
                  )}
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
