export interface ArticleAuthor {
  public_id: string
  name: string
}

export interface Article {
  public_id: string
  title: string
  content: string
  title_en?: string | null
  content_en?: string | null
  is_published: boolean
  is_announcement: boolean
  published_at: string | null
  created_at: string
  updated_at: string
  author: ArticleAuthor | null
}

export interface ArticlePayload {
  title?: string
  content?: string
  title_en?: string
  content_en?: string
  is_published?: boolean
  is_announcement?: boolean
}
