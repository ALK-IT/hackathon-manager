import { ApiError } from '../../../lib/api/client'

type Language = 'pl' | 'en'

export function getTeamsErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    if (error instanceof ApiError && error.status === 403)
      return 'You do not have permission to manage teams.'
    return 'Could not load teams. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania drużynami.'
    return 'Nie udało się pobrać drużyn. Spróbuj ponownie.'
  }

  return 'Nie udało się pobrać drużyn. Spróbuj ponownie.'
}

export function getSaveTeamErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.status === 403) return 'You do not have permission to manage teams.'
      if (error.errorCode === 'TEAM_NAME_TAKEN') return 'A team with this name already exists.'
      if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
        return 'Enter a valid team name.'
    }
    return 'Could not save the team. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania drużynami.'
    if (error.errorCode === 'TEAM_NAME_TAKEN') return 'Drużyna o tej nazwie już istnieje.'
    if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
      return 'Podaj poprawną nazwę drużyny.'
    return 'Nie udało się zapisać drużyny. Spróbuj ponownie.'
  }

  return 'Nie udało się zapisać drużyny. Spróbuj ponownie.'
}

export function getDeleteTeamErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.status === 403) return 'You do not have permission to manage teams.'
      if (error.errorCode === 'TEAM_DELETE_BLOCKED')
        return 'This team still has members or history and cannot be deleted.'
      if (error.status === 404) return 'This team does not exist or has been removed.'
    }
    return 'Could not delete the team. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania drużynami.'
    if (error.errorCode === 'TEAM_DELETE_BLOCKED')
      return 'Ta drużyna ma członków lub historię i nie może zostać usunięta.'
    if (error.status === 404) return 'Ta drużyna nie istnieje lub została usunięta.'
    return 'Nie udało się usunąć drużyny. Spróbuj ponownie.'
  }

  return 'Nie udało się usunąć drużyny. Spróbuj ponownie.'
}

export function getMoveMemberErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.errorCode === 'TEAM_FULL') return 'Team is full.'
      if (error.errorCode === 'TEAM_MEMBER_MISMATCH')
        return 'This participant cannot be moved to the selected team.'
      if (error.status === 403) return 'You do not have permission to manage team members.'
    }
    return 'Could not move the participant. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.errorCode === 'TEAM_FULL') return 'Drużyna pełna.'
    if (error.errorCode === 'TEAM_MEMBER_MISMATCH')
      return 'Tego uczestnika nie można przenieść do wybranej drużyny.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania członkami drużyn.'
    return 'Nie udało się przenieść uczestnika. Spróbuj ponownie.'
  }

  return 'Nie udało się przenieść uczestnika. Spróbuj ponownie.'
}

export function getRemoveMemberErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    if (error instanceof ApiError && error.status === 403)
      return 'You do not have permission to manage team members.'
    return 'Could not remove the participant from the team. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania członkami drużyn.'
    return 'Nie udało się wypisać uczestnika z drużyny. Spróbuj ponownie.'
  }

  return 'Nie udało się wypisać uczestnika z drużyny. Spróbuj ponownie.'
}
