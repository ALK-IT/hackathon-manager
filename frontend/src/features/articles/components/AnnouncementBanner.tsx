import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../../components/ui'
import { listArticles } from '../api/articlesApi'
import type { Article } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'
import { resolveLocalizedText } from '../../../common/localization'

const POLL_INTERVAL_MS = 60_000

interface AnnouncementBannerProps {
  hackathonPublicId: string
}

function pickNewestAnnouncement(articles: Article[]): Article | null {
  const announcements = articles.filter((article) => article.is_announcement && article.is_published)
  if (announcements.length === 0) return null
  return announcements.reduce((newest, article) => {
    const newestTime = Date.parse(newest.published_at ?? newest.created_at)
    const articleTime = Date.parse(article.published_at ?? article.created_at)
    return articleTime > newestTime ? article : newest
  })
}

export function AnnouncementBanner({ hackathonPublicId }: AnnouncementBannerProps) {
  const { language, t } = useTranslation()
  const [announcement, setAnnouncement] = useState<Article | null>(null)
  const [isDismissed, setIsDismissed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadAnnouncement() {
      try {
        const data = await listArticles(hackathonPublicId, controller.signal)
        if (!controller.signal.aborted) setAnnouncement(pickNewestAnnouncement(data))
      } catch {
        if (!controller.signal.aborted) setAnnouncement(null)
      }
    }

    void loadAnnouncement()
    const interval = setInterval(() => {
      const pollController = new AbortController()
      void (async () => {
        try {
          const data = await listArticles(hackathonPublicId, pollController.signal)
          if (!pollController.signal.aborted) setAnnouncement(pickNewestAnnouncement(data))
        } catch {
          if (!pollController.signal.aborted) setAnnouncement(null)
        }
      })()
      controller.signal.addEventListener('abort', () => pollController.abort())
    }, POLL_INTERVAL_MS)

    return () => {
      controller.abort()
      clearInterval(interval)
    }
  }, [hackathonPublicId])

  if (!announcement || isDismissed) return null

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-4 py-2 text-sm"
    >
      <Badge>{t.announcement}</Badge>
      <span className="font-medium">
        {resolveLocalizedText(language, announcement.title, announcement.title_en)}
      </span>
      <Link
        to={`/hackathons/${encodeURIComponent(hackathonPublicId)}/participant-area`}
        className="text-primary underline-offset-4 hover:underline"
      >
        {t.announcementLink}
      </Link>
      <button
        type="button"
        aria-label={t.announcementDismiss}
        onClick={() => setIsDismissed(true)}
        className="ml-auto rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        ✕
      </button>
    </div>
  )
}
