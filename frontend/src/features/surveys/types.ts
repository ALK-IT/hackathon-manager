export type SurveyQuestionType = 'scale_1_5' | 'text'

export interface SurveyQuestion {
  question: string
  type: SurveyQuestionType
  required: boolean
}

export interface Survey {
  public_id: string
  title: string
  description: string
  questions: SurveyQuestion[]
  is_open: boolean
  responses_count: number
  answered: boolean
  created_at: string
}

export interface SurveyList {
  items: Survey[]
}

export interface SurveyCreatePayload {
  title: string
  description: string
  questions: SurveyQuestion[]
  is_open: boolean
}

export interface SurveyUpdatePayload {
  title?: string
  is_open?: boolean
}

export interface SurveySubmitPayload {
  answers: Array<{ answer: number | string }>
}

export interface SurveyQuestionResult {
  question: string
  type: string
  average: number | null
  distribution: Record<string, number> | null
  texts: string[] | null
}

export interface SurveyResults {
  survey_public_id: string
  title: string
  responses_count: number
  questions: SurveyQuestionResult[]
}
