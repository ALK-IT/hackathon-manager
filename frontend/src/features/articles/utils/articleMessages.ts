import { ApiError } from '../../../lib/api/client'

type Language = 'pl' | 'en'

export function getArticlesErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    if (error instanceof ApiError && error.status === 403) return 'You do not have permission to view news.'
    return 'Could not load news. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do wyświetlania aktualności.'
    return 'Nie udało się pobrać aktualności. Spróbuj ponownie.'
  }

  return 'Nie udało się pobrać aktualności. Spróbuj ponownie.'
}

export function getSaveArticleErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    if (error instanceof ApiError && error.status === 403) return 'You do not have permission to manage news.'
    if (error instanceof ApiError && error.errorCode === 'VALIDATION_ERROR') return 'Check the article title and content.'
    return 'Could not save the article. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania aktualnościami.'
    if (error.errorCode === 'VALIDATION_ERROR') return 'Sprawdź tytuł i treść wpisu.'
    return 'Nie udało się zapisać wpisu. Spróbuj ponownie.'
  }

  return 'Nie udało się zapisać wpisu. Spróbuj ponownie.'
}

export function getDeleteArticleErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    if (error instanceof ApiError && error.status === 403) return 'You do not have permission to manage news.'
    if (error instanceof ApiError && error.status === 404) return 'This article does not exist or has been removed.'
    return 'Could not delete the article. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania aktualnościami.'
    if (error.status === 404) return 'Ten wpis nie istnieje lub został usunięty.'
    return 'Nie udało się usunąć wpisu. Spróbuj ponownie.'
  }

  return 'Nie udało się usunąć wpisu. Spróbuj ponownie.'
}
