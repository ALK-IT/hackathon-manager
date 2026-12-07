import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createArticle,
  deleteArticle,
  listArticles,
  updateArticle,
} from '../api/articlesApi'
import type { Article } from '../types'
import { ArticleManagerPanel } from './ArticleManagerPanel'

vi.mock('../api/articlesApi', () => ({
  createArticle: vi.fn(),
  deleteArticle: vi.fn(),
  listArticles: vi.fn(),
  updateArticle: vi.fn(),
}))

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

describe('ArticleManagerPanel', () => {
  beforeEach(() => vi.resetAllMocks())

  it('loads articles with draft and published badges', async () => {
    vi.mocked(listArticles).mockResolvedValue([publishedArticle, draftArticle])
    render(<ArticleManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Pierwszy wpis')).toBeInTheDocument()
    expect(screen.getByText('Opublikowany')).toBeInTheDocument()
    expect(screen.getByText('Drugi wpis')).toBeInTheDocument()
    expect(screen.getByText('Szkic')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Opublikuj' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cofnij publikację' })).toBeInTheDocument()
  })

  it('creates an article through the form', async () => {
    const createdArticle: Article = {
      ...draftArticle,
      public_id: 'article-3',
      title: 'Nowy wpis',
      content: 'Treść nowego wpisu.',
      is_published: true,
      is_announcement: false,
      published_at: '2020-03-01T09:00:00Z',
      created_at: '2020-03-01T09:00:00Z',
      updated_at: '2020-03-01T09:00:00Z',
    }
    vi.mocked(listArticles).mockResolvedValue([])
    vi.mocked(createArticle).mockResolvedValue(createdArticle)
    render(<ArticleManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Brak wpisów.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Tytuł'), { target: { value: 'Nowy wpis' } })
    fireEvent.change(screen.getByLabelText('Treść'), { target: { value: 'Treść nowego wpisu.' } })
    fireEvent.click(screen.getByLabelText('Opublikuj'))
    fireEvent.click(screen.getByRole('button', { name: 'Dodaj wpis' }))

    expect(await screen.findByText('Wpis został dodany.')).toBeInTheDocument()
    expect(createArticle).toHaveBeenCalledWith('hackathon-id', {
      title: 'Nowy wpis',
      content: 'Treść nowego wpisu.',
      is_published: true,
      is_announcement: false,
    })
    expect(screen.getByText('Nowy wpis')).toBeInTheDocument()
    expect(screen.getByText('Opublikowany')).toBeInTheDocument()
  })

  it('does not submit when the form is incomplete', async () => {
    vi.mocked(listArticles).mockResolvedValue([])
    render(<ArticleManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Brak wpisów.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Tytuł'), { target: { value: 'Sam tytuł' } })
    fireEvent.click(screen.getByRole('button', { name: 'Dodaj wpis' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Uzupełnij tytuł i treść wpisu.',
    )
    expect(createArticle).not.toHaveBeenCalled()
  })

  it('edits an existing article', async () => {
    vi.mocked(listArticles).mockResolvedValue([publishedArticle])
    vi.mocked(updateArticle).mockResolvedValue({
      ...publishedArticle,
      title: 'Zmieniony wpis',
    })
    render(<ArticleManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Pierwszy wpis')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Edytuj' }))

    const titleInput = screen.getByLabelText('Tytuł') as HTMLInputElement
    expect(titleInput.value).toBe('Pierwszy wpis')
    fireEvent.change(titleInput, { target: { value: 'Zmieniony wpis' } })
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz' }))

    expect(await screen.findByText('Wpis został zaktualizowany.')).toBeInTheDocument()
    expect(updateArticle).toHaveBeenCalledWith('hackathon-id', 'article-1', {
      title: 'Zmieniony wpis',
      content: 'Treść pierwszego wpisu.',
      is_published: true,
      is_announcement: false,
    })
    expect(screen.getByText('Zmieniony wpis')).toBeInTheDocument()
  })

  it('publishes a draft article from the list', async () => {
    vi.mocked(listArticles).mockResolvedValue([draftArticle])
    vi.mocked(updateArticle).mockResolvedValue({
      ...draftArticle,
      is_published: true,
      is_announcement: false,
      published_at: '2020-02-02T09:00:00Z',
    })
    render(<ArticleManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Drugi wpis')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Opublikuj' }))

    expect(await screen.findByText('Wpis został opublikowany.')).toBeInTheDocument()
    expect(updateArticle).toHaveBeenCalledWith('hackathon-id', 'article-2', {
      is_published: true,
      is_announcement: false,
    })
    expect(screen.getByText('Opublikowany')).toBeInTheDocument()
    expect(screen.queryByText('Szkic')).not.toBeInTheDocument()
  })

  it('unpublishes a published article from the list', async () => {
    vi.mocked(listArticles).mockResolvedValue([publishedArticle])
    vi.mocked(updateArticle).mockResolvedValue({
      ...publishedArticle,
      is_published: false,
      is_announcement: false,
      published_at: null,
    })
    render(<ArticleManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Pierwszy wpis')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cofnij publikację' }))

    expect(await screen.findByText('Publikacja wpisu została cofnięta.')).toBeInTheDocument()
    expect(updateArticle).toHaveBeenCalledWith('hackathon-id', 'article-1', {
      is_published: false,
      is_announcement: false,
    })
    expect(screen.getByText('Szkic')).toBeInTheDocument()
  })

  it('deletes an article only after confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    vi.mocked(listArticles).mockResolvedValue([draftArticle])
    vi.mocked(deleteArticle).mockResolvedValue(undefined)
    render(<ArticleManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Drugi wpis')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Usuń' }))
    expect(deleteArticle).not.toHaveBeenCalled()
    expect(confirmSpy).toHaveBeenCalledWith('Czy na pewno usunąć ten wpis?')

    confirmSpy.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'Usuń' }))
    expect(await screen.findByText('Brak wpisów.')).toBeInTheDocument()
    expect(deleteArticle).toHaveBeenCalledWith('hackathon-id', 'article-2')
    expect(screen.queryByText('Drugi wpis')).not.toBeInTheDocument()
  })

  it('shows a load error and allows retry', async () => {
    vi.mocked(listArticles).mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce([publishedArticle])
    render(<ArticleManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nie udało się pobrać aktualności. Spróbuj ponownie.',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }))
    expect(await screen.findByText('Pierwszy wpis')).toBeInTheDocument()
    expect(listArticles).toHaveBeenCalledTimes(2)
  })
})
