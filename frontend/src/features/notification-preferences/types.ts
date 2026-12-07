export type NotificationKind =
  | 'registration_status_changed'
  | 'article_published'
  | 'competition_category_published'
  | 'team_changed'
  | 'schedule_item_added'
  | 'signup_promoted'

export interface NotificationPreference {
  kind: NotificationKind
  in_app: boolean
  email: boolean
}

export interface NotificationPreferenceInput {
  kind: NotificationKind
  in_app: boolean
  email: boolean
}

export interface NotificationPreferences {
  items: NotificationPreference[]
}
