export interface CompetitionCriterion {
  name: string
  description: string | null
  max_points: number
}

export interface CompetitionCategory {
  public_id: string
  name: string
  description: string | null
  criteria: CompetitionCriterion[]
  visible_from: string
  submission_deadline: string
  created_at: string
  updated_at: string
}

export interface CompetitionCriterionPayload {
  name: string
  description?: string
  max_points: number
}

export interface CompetitionCategoryPayload {
  name?: string
  description?: string
  criteria?: CompetitionCriterionPayload[]
  visible_from?: string
  submission_deadline?: string
}

export interface CompetitionEntryTeam {
  public_id: string
  name: string
}

export interface CompetitionEntryUser {
  public_id: string
  name: string
}

export interface CompetitionEntry {
  public_id: string
  github_url: string
  team: CompetitionEntryTeam
  submitted_by: CompetitionEntryUser | null
  created_at: string
  updated_at: string
}

export interface CompetitionEntryList {
  items: CompetitionEntry[]
  total: number
}

export interface CompetitionEntryPayload {
  github_url: string
}
