export type ScheduleItemKind = 'talk' | 'workshop' | 'checkpoint' | 'meal' | 'other'

export interface ScheduleItem {
  public_id: string
  title: string
  description: string | null
  title_en?: string | null
  description_en?: string | null
  starts_at: string
  ends_at: string
  location: string | null
  kind: ScheduleItemKind
  capacity: number | null
  registration_opens: boolean
  signups_count: number
  created_at: string
  updated_at: string
}

export interface ScheduleItemPayload {
  title?: string
  description?: string
  title_en?: string
  description_en?: string
  starts_at?: string
  ends_at?: string
  location?: string
  kind?: ScheduleItemKind
  capacity?: number | null
  registration_opens?: boolean
}

export interface ScheduleSignupUser {
  public_id: string
  name: string
  email: string
  status: string
  position: number | null
}

export interface ScheduleSignupList {
  items: ScheduleSignupUser[]
}

export type ScheduleSignupStatus = 'signed_up' | 'waitlisted'

export interface ScheduleSignupResult {
  status: ScheduleSignupStatus
  position: number | null
}
