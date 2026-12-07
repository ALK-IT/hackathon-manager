import { ApiError } from '../../../lib/api/client'

type Language = 'pl' | 'en'

export function getTeamBoardErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    return 'Could not load the teams board. Try again.'
  }
  if (error instanceof ApiError && error.status === 401)
    return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
  return 'Nie udało się pobrać tablicy drużyn. Spróbuj ponownie.'
}

export function getApplyErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.errorCode === 'TEAM_APPLICATION_EXISTS')
        return 'You have already applied to this team.'
      if (error.errorCode === 'TEAM_NOT_RECRUITING')
        return 'This team is not recruiting.'
      if (error.errorCode === 'TEAM_FULL') return 'Team is full.'
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.status === 403) return 'You cannot apply to this team.'
    }
    return 'Could not send the application. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.errorCode === 'TEAM_APPLICATION_EXISTS')
      return 'Już aplikowałeś do tej drużyny.'
    if (error.errorCode === 'TEAM_NOT_RECRUITING') return 'Ta drużyna nie rekrutuje.'
    if (error.errorCode === 'TEAM_FULL') return 'Drużyna pełna.'
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie możesz aplikować do tej drużyny.'
    return 'Nie udało się wysłać podania. Spróbuj ponownie.'
  }

  return 'Nie udało się wysłać podania. Spróbuj ponownie.'
}

export function getWithdrawErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.errorCode === 'TEAM_APPLICATION_CLOSED')
        return 'This application has already been decided.'
      if (error.status === 401) return 'Sign in again and retry.'
    }
    return 'Could not withdraw the application. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.errorCode === 'TEAM_APPLICATION_CLOSED')
      return 'To podanie zostało już rozpatrzone.'
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    return 'Nie udało się wycofać podania. Spróbuj ponownie.'
  }

  return 'Nie udało się wycofać podania. Spróbuj ponownie.'
}

export function getRecruitingErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    return 'Could not change the recruiting status.'
  }
  if (error instanceof ApiError && error.status === 401)
    return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
  return 'Nie udało się zmienić statusu rekrutacji.'
}

export function getApplicationsErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    return 'Could not load applications.'
  }
  if (error instanceof ApiError && error.status === 401)
    return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
  return 'Nie udało się pobrać podań.'
}

export function getDecideErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.errorCode === 'TEAM_APPLICATION_CLOSED')
        return 'This application has already been decided.'
      if (error.errorCode === 'TEAM_FULL') return 'Team is full.'
      if (error.status === 401) return 'Sign in again and retry.'
    }
    return 'Could not decide this application.'
  }
  if (error instanceof ApiError) {
    if (error.errorCode === 'TEAM_APPLICATION_CLOSED')
      return 'To podanie zostało już rozpatrzone.'
    if (error.errorCode === 'TEAM_FULL') return 'Drużyna pełna.'
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    return 'Nie udało się rozpatrzyć podania.'
  }

  return 'Nie udało się rozpatrzyć podania.'
}
