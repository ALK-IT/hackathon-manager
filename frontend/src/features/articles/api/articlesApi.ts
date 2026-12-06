import type { Article, ArticlePayload } from '../types'
import { apiRequest } from '../../../lib/api/client'

export function listArticles(hackathonPublicId: string, signal?: AbortSignal) {
  return apiRequest<Article[]>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/articles`,
    { signal },
  )
}

export function getArticle(
  hackathonPublicId: string,
  articlePublicId: string,
  signal?: AbortSignal,
) {
  return apiRequest<Article>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/articles/${encodeURIComponent(articlePublicId)}`,
    { signal },
  )
}

export function createArticle(hackathonPublicId: string, data: ArticlePayload) {
  return apiRequest<Article>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/articles`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function updateArticle(
  hackathonPublicId: string,
  articlePublicId: string,
  data: ArticlePayload,
) {
  return apiRequest<Article>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/articles/${encodeURIComponent(articlePublicId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function deleteArticle(hackathonPublicId: string, articlePublicId: string) {
  return apiRequest<void>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/articles/${encodeURIComponent(articlePublicId)}`,
    { method: 'DELETE' },
  )
}
