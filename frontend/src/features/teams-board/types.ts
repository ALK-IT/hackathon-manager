export interface TeamBoardEntry {
  public_id: string
  name: string
  members: number
  max_team_size: number
  free_seats: number
}

export interface TeamBoard {
  items: TeamBoardEntry[]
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

export type TeamApplicationAction = 'accept' | 'decline'
