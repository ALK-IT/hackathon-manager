import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listArticles } from '../api/articlesApi'
import type { Article } from '../types'
import { ArticleList } from './ArticleList'

vi.mock('../api/articlesApi', () => ({ listArticles: vi.fn() }))

const publishedArticle: Article = {
  public_id: 'article-1',
  title: 'Pierwszy wpis',
  content: 'Treść pierwszego wpisu.',
  is_published: true,
  is_announcement: false,
  published_at: '2020-01-01T10:00:00Z',
  created_at: '2020-01-01T09:00:00Z',
  updated_at: '2020-01-01T10:00:00Z',
  author: { public_id: 'user-1', name: 'Organizator' },
}

const draftArticle: Article = {
  public_id: 'article-2',
  title: 'Drugi wpis',
  content: 'Treść drugiego wpisu.',
  is_published: false,
  is_announcement: false,
  published_at: null,
  created_at: '2020-02-01T09:00:00Z',
  updated_at: '2020-02-01T09:00:00Z',
  author: null,
}

describe('ArticleList', () => {
  beforeEach(() => vi.resetAllMocks())

  it('renders articles without draft badges in participant mode', async () => {
    vi.mocked(listArticles).mockResolvedValue([publishedArticle])
    render(<ArticleList hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Pierwszy wpis')).toBeInTheDocument()
    expect(screen.getByText('Treść pierwszego wpisu.')).toBeInTheDocument()
    expect(screen.getByText('Organizator')).toBeInTheDocument()
    expect(screen.queryByText('Szkic')).not.toBeInTheDocument()
    expect(listArticles).toHaveBeenCalledWith('hackathon-id', expect.any(AbortSignal))
  })

  it('shows draft badges in manager mode', async () => {
    vi.mocked(listArticles).mockResolvedValue([publishedArticle, draftArticle])
    render(<ArticleList hackathonPublicId="hackathon-id" isManager />)

    expect(await screen.findByText('Drugi wpis')).toBeInTheDocument()
    expect(screen.getByText('Szkic')).toBeInTheDocument()
    expect(screen.queryByText('Opublikowany')).not.toBeInTheDocument()
  })

  it('marks recently published articles as new', async () => {
    const recentArticle: Article = {
      ...publishedArticle,
      public_id: 'article-recent',
      title: 'Świeży wpis',
      published_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    }
    vi.mocked(listArticles).mockResolvedValue([recentArticle])
    render(<ArticleList hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Świeży wpis')).toBeInTheDocument()
    expect(screen.getByText('Nowy')).toBeInTheDocument()
  })

  it('shows an empty message when there are no articles', async () => {
    vi.mocked(listArticles).mockResolvedValue([])
    render(<ArticleList hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Brak wpisów.')).toBeInTheDocument()
  })

  it('shows a load error and allows retry', async () => {
    vi.mocked(listArticles).mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce([publishedArticle])
    render(<ArticleList hackathonPublicId="hackathon-id" />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nie udało się pobrać aktualności. Spróbuj ponownie.',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }))
    expect(await screen.findByText('Pierwszy wpis')).toBeInTheDocument()
    expect(listArticles).toHaveBeenCalledTimes(2)
  })
})
