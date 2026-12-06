import { ApiError } from '../../../lib/api/client'
import type { ScheduleItemKind } from '../types'

type Language = 'pl' | 'en'

const KIND_LABELS: Record<ScheduleItemKind, Record<Language, string>> = {
  talk: { pl: 'Prelekcja', en: 'Lecture' },
  workshop: { pl: 'Warsztat', en: 'Workshop' },
  checkpoint: { pl: 'Checkpoint', en: 'Checkpoint' },
  meal: { pl: 'Posiłek', en: 'Meal' },
  other: { pl: 'Inne', en: 'Other' },
}

export function getScheduleKindLabel(kind: ScheduleItemKind, language: Language = 'pl'): string {
  return KIND_LABELS[kind][language]
}

export const SCHEDULE_KINDS: ScheduleItemKind[] = [
  'talk',
  'workshop',
  'checkpoint',
  'meal',
  'other',
]

export function getScheduleErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    return 'Could not load the agenda. Try again.'
  }
  if (error instanceof ApiError && error.status === 401)
    return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
  return 'Nie udało się pobrać harmonogramu. Spróbuj ponownie.'
}

export function getSaveScheduleItemErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.status === 403) return 'You do not have permission to manage the agenda.'
      if (error.errorCode === 'INVALID_SCHEDULE_ITEM')
        return 'Check the times: the item must be inside the hackathon window and end after it starts.'
      if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
        return 'Check the agenda item details, including the start and end times.'
    }
    return 'Could not save the agenda item. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania harmonogramem.'
    if (error.errorCode === 'INVALID_SCHEDULE_ITEM')
      return 'Sprawdź godziny: punkt programu musi mieścić się w ramach hackathonu i kończyć się po rozpoczęciu.'
    if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
      return 'Sprawdź dane punktu programu, w tym godzinę początku i końca.'
    return 'Nie udało się zapisać punktu programu. Spróbuj ponownie.'
  }

  return 'Nie udało się zapisać punktu programu. Spróbuj ponownie.'
}

export function getDeleteScheduleItemErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.status === 403) return 'You do not have permission to manage the agenda.'
      if (error.status === 404) return 'This agenda item does not exist or has been removed.'
    }
    return 'Could not delete the agenda item. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania harmonogramem.'
    if (error.status === 404) return 'Ten punkt programu nie istnieje lub został usunięty.'
    return 'Nie udało się usunąć punktu programu. Spróbuj ponownie.'
  }

  return 'Nie udało się usunąć punktu programu. Spróbuj ponownie.'
}

export function getScheduleSignupErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.errorCode === 'SCHEDULE_ITEM_FULL')
        return 'This agenda item has reached its capacity.'
      if (error.errorCode === 'SCHEDULE_SIGNUP_CLOSED')
        return 'Signups are closed for this agenda item.'
      if (error.errorCode === 'SCHEDULE_ALREADY_SIGNED_UP')
        return 'You are already signed up for this agenda item.'
    }
    return 'Could not sign up for the agenda item. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.errorCode === 'SCHEDULE_ITEM_FULL')
      return 'Osiągnięto limit miejsc dla tego punktu programu.'
    if (error.errorCode === 'SCHEDULE_SIGNUP_CLOSED')
      return 'Zapisy na ten punkt programu są zamknięte.'
    if (error.errorCode === 'SCHEDULE_ALREADY_SIGNED_UP')
      return 'Już jesteś zapisany na ten punkt programu.'
    return 'Nie udało się zapisać na punkt programu. Spróbuj ponownie.'
  }

  return 'Nie udało się zapisać na punkt programu. Spróbuj ponownie.'
}

export function getScheduleWithdrawErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.errorCode === 'SCHEDULE_SIGNUP_NOT_FOUND')
        return 'You are not signed up for this agenda item.'
    }
    return 'Could not withdraw from the agenda item. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.errorCode === 'SCHEDULE_SIGNUP_NOT_FOUND')
      return 'Nie jesteś zapisany na ten punkt programu.'
    return 'Nie udało się wypisać z punktu programu. Spróbuj ponownie.'
  }

  return 'Nie udało się wypisać z punktu programu. Spróbuj ponownie.'
}
