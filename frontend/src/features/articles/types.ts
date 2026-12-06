export interface ArticleAuthor {
  public_id: string
  name: string
}

export interface Article {
  public_id: string
  title: string
  content: string
  is_published: boolean
  published_at: string | null
  created_at: string
  updated_at: string
  author: ArticleAuthor | null
}

export interface ArticlePayload {
  title?: string
  content?: string
  is_published?: boolean
}
