export type ScheduleItemKind = 'talk' | 'workshop' | 'checkpoint' | 'meal' | 'other'

export interface ScheduleItem {
  public_id: string
  title: string
  description: string | null
  starts_at: string
  ends_at: string
  location: string | null
  kind: ScheduleItemKind
  created_at: string
  updated_at: string
}

export interface ScheduleItemPayload {
  title: string
  description?: string
  starts_at: string
  ends_at: string
  location?: string
  kind?: ScheduleItemKind
}
