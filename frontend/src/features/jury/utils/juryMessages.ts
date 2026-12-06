import { ApiError } from '../../../lib/api/client'

type Language = 'pl' | 'en'

export function getJuryErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.status === 403) return 'You do not have permission to manage the jury.'
      if (error.errorCode === 'JUROR_USER_NOT_FOUND')
        return 'No account exists with this email address.'
      if (error.errorCode === 'JUROR_ALREADY_ASSIGNED')
        return 'This user is already a juror for this hackathon.'
      if (error.errorCode === 'JUROR_ASSIGNMENT_EXISTS')
        return 'This juror is already assigned to this category.'
      if (error.errorCode === 'JUROR_NOT_FOUND')
        return 'Juror does not exist for this hackathon.'
      if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
        return 'Enter a valid email address.'
    }
    return 'Jury operation failed. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania jury.'
    if (error.errorCode === 'JUROR_USER_NOT_FOUND')
      return 'Nie istnieje konto z tym adresem e-mail.'
    if (error.errorCode === 'JUROR_ALREADY_ASSIGNED')
      return 'Ten użytkownik jest już jurorem tego hackathonu.'
    if (error.errorCode === 'JUROR_ASSIGNMENT_EXISTS')
      return 'Ten juror jest już przypisany do tej kategorii.'
    if (error.errorCode === 'JUROR_NOT_FOUND') return 'Juror nie istnieje dla tego hackathonu.'
    if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
      return 'Podaj poprawny adres e-mail.'
    return 'Operacja na jury nie powiodła się. Spróbuj ponownie.'
  }
  return 'Operacja na jury nie powiodła się. Spróbuj ponownie.'
}

export function getMyCategoriesErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (error instanceof ApiError && error.errorCode === 'JUROR_NOT_FOUND') return ''
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    return 'Could not load your categories. Try again.'
  }
  if (error instanceof ApiError && error.status === 401)
    return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
  return 'Nie udało się pobrać Twoich kategorii. Spróbuj ponownie.'
}
