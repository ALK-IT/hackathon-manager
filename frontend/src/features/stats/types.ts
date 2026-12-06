export interface RegistrationDailyEntry {
  date: string
  count: number
}

export interface RegistrationStats {
  total: number
  pending: number
  accepted: number
  rejected: number
  withdrawn: number
  daily: RegistrationDailyEntry[]
}

export interface AttendanceStats {
  checked_in: number
  accepted: number
  checked_in_percentage: number
}

export interface TeamStats {
  total: number
  full: number
  with_free_seats: number
  average_size: number
}

export interface CompetitionCategoryStats {
  public_id: string
  name: string
  entries: number
  evaluated: number
  average_score: number | null
  votes: number
}

export interface TaskStats {
  public_id: string
  title: string
  submissions: number
  evaluated: number
}

export interface ResourceStats {
  items_total: number
  items_assigned: number
  items_available: number
}

export interface HackathonStats {
  registrations: RegistrationStats
  attendance: AttendanceStats
  teams: TeamStats
  competition_categories: CompetitionCategoryStats[]
  tasks: TaskStats[]
  resources: ResourceStats
}
