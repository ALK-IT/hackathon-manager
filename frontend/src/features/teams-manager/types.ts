export interface TeamMember {
  public_id: string
  name: string
}

export interface TeamCreated {
  public_id: string
  name: string
  join_code: string
  recruiting?: boolean
}

export interface TeamDetail {
  public_id: string
  name: string
  join_code?: string
  recruiting?: boolean
  participants: TeamMember[]
}

export interface TeamApplication {
  public_id: string
  user_public_id: string
  name: string
  email: string
  status: string
  message: string | null
  created_at: string
}

export interface TeamApplicationList {
  items: TeamApplication[]
}

export interface TeamList {
  items: TeamDetail[]
  total: number
  limit: number
  offset: number
}

export interface CreateTeamPayload {
  name: string
}

export interface AddTeamMemberPayload {
  registration_public_id: string
}
