import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listArticles } from '../api/articlesApi'
import type { Article } from '../types'
import { AnnouncementBanner } from './AnnouncementBanner'

vi.mock('../api/articlesApi', () => ({
  listArticles: vi.fn(),
}))

function makeArticle(overrides: Partial<Article>): Article {
  return {
    public_id: 'article-1',
    title: 'Ogłoszenie startowe',
    content: 'Treść',
    is_published: true,
    is_announcement: false,
    published_at: '2030-06-01T09:00:00Z',
    created_at: '2030-06-01T09:00:00Z',
    updated_at: '2030-06-01T09:00:00Z',
    author: null,
    ...overrides,
  }
}

describe('AnnouncementBanner', () => {
  beforeEach(() => vi.resetAllMocks())

  it('shows the newest published announcement and dismisses it for the session', async () => {
    vi.mocked(listArticles).mockResolvedValue([
      makeArticle({
        public_id: 'article-old',
        title: 'Starsze ogłoszenie',
        created_at: '2030-06-01T08:00:00Z',
        is_announcement: true,
      }),
      makeArticle({
        public_id: 'article-new',
        title: 'Najnowsze ogłoszenie',
        created_at: '2030-06-02T08:00:00Z',
        published_at: '2030-06-02T08:00:00Z',
        is_announcement: true,
      }),
      makeArticle({ public_id: 'article-plain', title: 'Zwykły wpis' }),
    ])

    render(
      <MemoryRouter>
        <AnnouncementBanner hackathonPublicId="hackathon-id" />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Najnowsze ogłoszenie')).toBeInTheDocument()
    expect(screen.queryByText('Starsze ogłoszenie')).not.toBeInTheDocument()
    expect(listArticles).toHaveBeenCalledWith('hackathon-id', expect.any(AbortSignal))

    fireEvent.click(screen.getByRole('button', { name: 'Ukryj ogłoszenie' }))
    await waitFor(() =>
      expect(screen.queryByText('Najnowsze ogłoszenie')).not.toBeInTheDocument(),
    )
  })

  it('renders nothing when there are no announcements', async () => {
    vi.mocked(listArticles).mockResolvedValue([makeArticle({ title: 'Zwykły wpis' })])

    render(
      <MemoryRouter>
        <AnnouncementBanner hackathonPublicId="hackathon-id" />
      </MemoryRouter>,
    )

    await waitFor(() => expect(listArticles).toHaveBeenCalled())
    expect(screen.queryByText('Zwykły wpis')).not.toBeInTheDocument()
  })
})
