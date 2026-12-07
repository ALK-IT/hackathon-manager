import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Card, Spinner } from '../../../components/ui'
import { listArticles } from '../api/articlesApi'
import type { Article } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import { resolveLocalizedText } from '../../../common/localization'
import { getArticlesErrorMessage } from '../utils/articleMessages'

interface ArticleListProps {
  hackathonPublicId: string
  isManager?: boolean
}

const NEW_PERIOD_MS = 7 * 24 * 60 * 60 * 1000

function isNewArticle(article: Article, now: number): boolean {
  if (!article.published_at) return false
  const publishedAt = Date.parse(article.published_at)
  return !Number.isNaN(publishedAt) && now - publishedAt < NEW_PERIOD_MS
}

export function ArticleList({ hackathonPublicId, isManager = false }: ArticleListProps) {
  const { language, t } = useTranslation()
  const [articles, setArticles] = useState<Article[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [now, setNow] = useState(0)

  useEffect(() => {
    setNow(Date.now())
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setError(null)

    async function loadArticles() {
      try {
        const data = await listArticles(hackathonPublicId, controller.signal)
        if (!controller.signal.aborted) {
          setArticles(
            [...data]
              .sort(
                (first, second) => Date.parse(second.created_at) - Date.parse(first.created_at),
              )
              .sort(
                (first, second) =>
                  Number(Boolean(second.is_announcement)) - Number(Boolean(first.is_announcement)),
              ),
          )
        }
      } catch (requestError) {
        if (requestError instanceof Error && requestError.name === 'AbortError') return
        if (!controller.signal.aborted) setError(getArticlesErrorMessage(requestError, language))
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadArticles()
    return () => controller.abort()
  }, [hackathonPublicId, language, requestVersion, isManager])

  return (
    <section aria-labelledby="articles-list-heading">
      <h2 id="articles-list-heading" className="text-xl font-semibold tracking-tight">
        {t.articlesTitle}
      </h2>

      {isLoading && (
        <Spinner label={language === 'en' ? 'Loading news…' : 'Ładowanie aktualności…'} />
      )}

      {error && (
        <div className="grid gap-2">
          <Alert variant="error">{error}</Alert>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setRequestVersion((value) => value + 1)}
          >
            {t.retry}
          </Button>
        </div>
      )}

      {!isLoading && !error && articles.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.articlesEmpty}</p>
      )}

      {!isLoading && !error && articles.length > 0 && (
        <ul className="mt-4 grid gap-4">
          {articles.map((article) => (
            <li key={article.public_id}>
              <Card className="grid gap-2 p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold">
                    {resolveLocalizedText(language, article.title, article.title_en)}
                  </h3>
                  {isNewArticle(article, now) && <Badge>{t.articlesNew}</Badge>}
                  {article.is_announcement && (
                    <Badge variant="success">{t.announcement}</Badge>
                  )}
                  {isManager && !article.is_published && (
                    <Badge variant="warning">{t.draft}</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  <span>
                    {new Date(article.published_at ?? article.created_at).toLocaleString(
                      language === 'en' ? 'en-US' : 'pl-PL',
                    )}
                  </span>
                  {article.author && (
                    <>
                      {' — '}
                      <span>{article.author.name}</span>
                    </>
                  )}
                </p>
                <p className="whitespace-pre-wrap">
                  {resolveLocalizedText(language, article.content, article.content_en)}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
