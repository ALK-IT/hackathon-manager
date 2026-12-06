export interface TeamMember {
  public_id: string
  name: string
}

export interface TeamCreated {
  public_id: string
  name: string
  join_code: string
}

export interface TeamDetail {
  public_id: string
  name: string
  join_code?: string
  participants: TeamMember[]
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
