import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Label, Spinner, Switch, Textarea } from '../../../components/ui'
import { FormField } from '../../auth/components/FormField'
import { LocalizedFieldTabs } from '../../../common/LocalizedFieldTabs'
import { hasEnTranslation } from '../../../common/localization'
import {
  createArticle,
  deleteArticle,
  listArticles,
  updateArticle,
} from '../api/articlesApi'
import type { Article } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import {
  getArticlesErrorMessage,
  getDeleteArticleErrorMessage,
  getSaveArticleErrorMessage,
} from '../utils/articleMessages'

interface ArticleManagerPanelProps {
  hackathonPublicId: string
}

function sortArticles(articles: Article[]): Article[] {
  return [...articles].sort(
    (first, second) => Date.parse(second.created_at) - Date.parse(first.created_at),
  )
}

export function ArticleManagerPanel({ hackathonPublicId }: ArticleManagerPanelProps) {
  const { language, t } = useTranslation()
  const [articles, setArticles] = useState<Article[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [title, setTitle] = useState('')
  const [titleEn, setTitleEn] = useState('')
  const [content, setContent] = useState('')
  const [contentEn, setContentEn] = useState('')
  const [isPublished, setIsPublished] = useState(false)
  const [isAnnouncement, setIsAnnouncement] = useState(false)
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function loadArticles() {
      try {
        const data = await listArticles(hackathonPublicId, controller.signal)
        if (!controller.signal.aborted) setArticles(sortArticles(data))
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (!controller.signal.aborted) setLoadError(getArticlesErrorMessage(error, language))
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadArticles()
    return () => controller.abort()
  }, [hackathonPublicId, language, requestVersion])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedTitle = title.trim()
    const normalizedContent = content.trim()

    if (!normalizedTitle || !normalizedContent) {
      setSubmitError(
        language === 'en'
          ? 'Enter the article title and content.'
          : 'Uzupełnij tytuł i treść wpisu.',
      )
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)
    setSuccessMessage(null)

    try {
      const payload = {
        title: normalizedTitle,
        content: normalizedContent,
        title_en: titleEn.trim() || undefined,
        content_en: contentEn.trim() || undefined,
        is_published: isPublished,
        is_announcement: isAnnouncement,
      }
      const article = editingArticleId
        ? await updateArticle(hackathonPublicId, editingArticleId, payload)
        : await createArticle(hackathonPublicId, payload)
      setArticles((current) => {
        const next = editingArticleId
          ? current.map((item) => (item.public_id === editingArticleId ? article : item))
          : [...current, article]
        return sortArticles(next)
      })
      resetForm()
      setSuccessMessage(
        editingArticleId
          ? language === 'en'
            ? 'Article updated.'
            : 'Wpis został zaktualizowany.'
          : language === 'en'
            ? 'Article added.'
            : 'Wpis został dodany.',
      )
    } catch (error) {
      setSubmitError(getSaveArticleErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  function resetForm() {
    setTitle('')
    setTitleEn('')
    setContent('')
    setContentEn('')
    setIsPublished(false)
    setIsAnnouncement(false)
    setEditingArticleId(null)
  }

  function startEditing(article: Article) {
    setEditingArticleId(article.public_id)
    setTitle(article.title)
    setTitleEn(article.title_en ?? '')
    setContent(article.content)
    setContentEn(article.content_en ?? '')
    setIsPublished(article.is_published)
    setIsAnnouncement(Boolean(article.is_announcement))
    setSubmitError(null)
    setSuccessMessage(null)
  }

  function cancelEditing() {
    resetForm()
    setSubmitError(null)
  }

  async function handleTogglePublished(article: Article) {
    setSubmitError(null)
    setSuccessMessage(null)

    try {
      const updated = await updateArticle(hackathonPublicId, article.public_id, {
        is_published: !article.is_published,
        is_announcement: Boolean(article.is_announcement),
      })
      setArticles((current) =>
        current.map((item) => (item.public_id === article.public_id ? updated : item)),
      )
      setSuccessMessage(
        updated.is_published
          ? language === 'en'
            ? 'Article published.'
            : 'Wpis został opublikowany.'
          : language === 'en'
            ? 'Article unpublished.'
            : 'Publikacja wpisu została cofnięta.',
      )
    } catch (error) {
      setSubmitError(getSaveArticleErrorMessage(error, language))
    }
  }

  async function handleDelete(article: Article) {
    if (!window.confirm(t.confirmDeleteArticle)) return

    setSubmitError(null)
    setSuccessMessage(null)

    try {
      await deleteArticle(hackathonPublicId, article.public_id)
      setArticles((current) =>
        current.filter((item) => item.public_id !== article.public_id),
      )
      if (editingArticleId === article.public_id) cancelEditing()
    } catch (error) {
      setSubmitError(getDeleteArticleErrorMessage(error, language))
    }
  }

  return (
    <section aria-labelledby="articles-manager-heading">
      <h2 id="articles-manager-heading" className="text-xl font-semibold tracking-tight">
        {t.articlesTitle}
      </h2>

      {isLoading && (
        <Spinner label={language === 'en' ? 'Loading news…' : 'Ładowanie aktualności…'} />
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

      {!isLoading && !loadError && articles.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.articlesEmpty}</p>
      )}

      {articles.length > 0 && (
        <ul className="mt-4 grid gap-4">
          {articles.map((article) => (
            <li key={article.public_id} className="grid gap-2 rounded-lg border border-border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <strong>{article.title}</strong>
                {!hasEnTranslation(article.title, article.title_en) && (
                  <Badge variant="warning">{t.missingEnTranslation}</Badge>
                )}
                {article.is_announcement && <Badge variant="success">{t.announcement}</Badge>}
                {article.is_published ? (
                  <Badge variant="success">{t.published}</Badge>
                ) : (
                  <Badge variant="warning">{t.draft}</Badge>
                )}
              </div>
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                {article.content}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="ghost" onClick={() => startEditing(article)}>
                  {t.editArticle}
                </Button>
                {!article.is_announcement && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => void handleTogglePublished(article)}
                  >
                    {article.is_published ? t.unpublish : t.publish}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => void handleDelete(article)}
                >
                  {t.deleteArticle}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="mt-6 grid gap-4" onSubmit={handleSubmit} noValidate>
        <h3 className="text-lg font-semibold">
          {editingArticleId ? t.editArticle : t.addArticle}
        </h3>
        <LocalizedFieldTabs
          pl={
            <FormField
              id="article-title"
              label={t.articleTitle}
              value={title}
              maxLength={200}
              required
              onChange={(event) => setTitle(event.target.value)}
            />
          }
          en={
            <FormField
              id="article-title-en"
              label={`${t.articleTitle} (EN)`}
              value={titleEn}
              maxLength={200}
              onChange={(event) => setTitleEn(event.target.value)}
            />
          }
        />
        <LocalizedFieldTabs
          pl={
            <div className="grid gap-2">
              <Label htmlFor="article-content">{t.articleContent}</Label>
              <Textarea
                id="article-content"
                value={content}
                maxLength={20_000}
                rows={8}
                required
                onChange={(event) => setContent(event.target.value)}
              />
            </div>
          }
          en={
            <div className="grid gap-2">
              <Label htmlFor="article-content-en">{`${t.articleContent} (EN)`}</Label>
              <Textarea
                id="article-content-en"
                value={contentEn}
                maxLength={20_000}
                rows={8}
                onChange={(event) => setContentEn(event.target.value)}
              />
            </div>
          }
        />
        <div className="flex items-center gap-2">
          <input
            id="article-published"
            type="checkbox"
            checked={isPublished}
            disabled={isAnnouncement}
            onChange={(event) => setIsPublished(event.target.checked)}
            className="size-4"
          />
          <Label htmlFor="article-published">{t.publish}</Label>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="article-announcement">{t.announcementLabel}</Label>
          <Switch
            id="article-announcement"
            checked={isAnnouncement}
            onCheckedChange={(checked) => {
              setIsAnnouncement(checked)
              if (checked) setIsPublished(true)
            }}
          />
        </div>
        {submitError && <Alert variant="error">{submitError}</Alert>}
        {successMessage && <Alert>{successMessage}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="ghost" disabled={isSubmitting}>
            {isSubmitting ? t.saving : editingArticleId ? t.saveArticle : t.addArticle}
          </Button>
          {editingArticleId && (
            <Button type="button" variant="ghost" onClick={cancelEditing}>
              {t.cancel}
            </Button>
          )}
        </div>
      </form>
    </section>
  )
}
