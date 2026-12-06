export interface CompetitionCriterion {
  name: string
  description: string | null
  max_points: number
}

export interface CompetitionCategory {
  public_id: string
  name: string
  description: string | null
  name_en?: string | null
  description_en?: string | null
  criteria: CompetitionCriterion[]
  visible_from: string
  submission_deadline: string
  results_visible: boolean
  voting_enabled: boolean
  voting_deadline: string | null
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
  name_en?: string
  description_en?: string
  criteria?: CompetitionCriterionPayload[]
  visible_from?: string
  submission_deadline?: string
  results_visible?: boolean
}

export interface CompetitionEntryTeam {
  public_id: string
  name: string
}

export interface CompetitionEntryUser {
  public_id: string
  name: string
}

export interface CompetitionCriterionScore {
  criterion_index: number
  points: number
}

export interface CompetitionEvaluation {
  score: number
  criterion_scores: CompetitionCriterionScore[]
  feedback: string | null
  evaluated_by: CompetitionEntryUser | null
  evaluated_at: string
}

export interface CompetitionEvaluationPayload {
  criterion_scores: CompetitionCriterionScore[]
  feedback?: string
}

export interface CompetitionEntry {
  public_id: string
  github_url: string
  team: CompetitionEntryTeam
  submitted_by: CompetitionEntryUser | null
  evaluation: CompetitionEvaluation | null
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

export interface CompetitionLeaderboardEntry {
  rank: number
  team_public_id: string
  team_name: string
  total_score: number
}

export interface CompetitionLeaderboard {
  items: CompetitionLeaderboardEntry[]
}

export interface CompetitionVote {
  public_id: string
  category_id: string
  entry_id: string
}
