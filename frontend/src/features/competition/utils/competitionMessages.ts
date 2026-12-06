import { ApiError } from '../../../lib/api/client'

type Language = 'pl' | 'en'

export function getCategoriesErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    if (error instanceof ApiError && error.status === 403)
      return 'You do not have permission to view competition categories.'
    return 'Could not load competition categories. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do wyświetlania kategorii konkursowych.'
    return 'Nie udało się pobrać kategorii konkursowych. Spróbuj ponownie.'
  }

  return 'Nie udało się pobrać kategorii konkursowych. Spróbuj ponownie.'
}

export function getSaveCategoryErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.status === 403) return 'You do not have permission to manage competition categories.'
      if (error.errorCode === 'COMPETITION_CATEGORY_NAME_TAKEN')
        return 'A category with this name already exists.'
      if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
        return 'Check the category details, including the submission deadline.'
    }
    return 'Could not save the category. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania kategoriami konkursowymi.'
    if (error.errorCode === 'COMPETITION_CATEGORY_NAME_TAKEN')
      return 'Kategoria o tej nazwie już istnieje.'
    if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
      return 'Sprawdź dane kategorii, w tym termin zgłoszeń.'
    return 'Nie udało się zapisać kategorii. Spróbuj ponownie.'
  }

  return 'Nie udało się zapisać kategorii. Spróbuj ponownie.'
}

export function getDeleteCategoryErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    if (error instanceof ApiError && error.status === 403)
      return 'You do not have permission to manage competition categories.'
    if (error instanceof ApiError && error.status === 404)
      return 'This category does not exist or has been removed.'
    return 'Could not delete the category. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do zarządzania kategoriami konkursowymi.'
    if (error.status === 404) return 'Ta kategoria nie istnieje lub została usunięta.'
    return 'Nie udało się usunąć kategorii. Spróbuj ponownie.'
  }

  return 'Nie udało się usunąć kategorii. Spróbuj ponownie.'
}

export function getEntriesErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    return 'Could not load entries. Try again.'
  }
  if (error instanceof ApiError && error.status === 401)
    return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
  return 'Nie udało się pobrać zgłoszeń. Spróbuj ponownie.'
}

export function getSubmitEntryErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.status === 403 && error.errorCode === 'REGISTRATION_NOT_ACCEPTED')
        return 'Your registration must be accepted before you can submit entries.'
      if (error.status === 403) return 'You do not have permission to submit entries.'
      if (error.errorCode === 'SUBMISSION_DEADLINE_PASSED') return 'The submission deadline has passed.'
      if (error.errorCode === 'TEAM_REQUIRED_FOR_SUBMISSION') return 'You need a team to submit an entry.'
      if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
        return 'Enter a valid GitHub repository link.'
    }
    return 'Could not save the entry. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403 && error.errorCode === 'REGISTRATION_NOT_ACCEPTED')
      return 'Twoje zgłoszenie rejestracyjne musi zostać zaakceptowane, aby móc wysyłać prace.'
    if (error.status === 403) return 'Nie masz uprawnień do wysyłania zgłoszeń.'
    if (error.errorCode === 'SUBMISSION_DEADLINE_PASSED') return 'Termin zgłoszeń minął.'
    if (error.errorCode === 'TEAM_REQUIRED_FOR_SUBMISSION')
      return 'Aby wysłać zgłoszenie, musisz należeć do drużyny.'
    if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
      return 'Podaj poprawny link do repozytorium na GitHubie.'
    return 'Nie udało się zapisać zgłoszenia. Spróbuj ponownie.'
  }

  return 'Nie udało się zapisać zgłoszenia. Spróbuj ponownie.'
}

export function getEvaluateEntryErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.status === 403) return 'You do not have permission to evaluate entries.'
      if (error.errorCode === 'SUBMISSION_NOT_CLOSED')
        return 'Evaluation is possible after the submission deadline.'
      if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
        return 'Check the points for each criterion, including the maximum limits.'
    }
    return 'Could not save the evaluation. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Nie masz uprawnień do oceniania zgłoszeń.'
    if (error.errorCode === 'SUBMISSION_NOT_CLOSED')
      return 'Oceny są możliwe po terminie zgłoszeń.'
    if (error.status === 422 || error.errorCode === 'VALIDATION_ERROR')
      return 'Sprawdź punkty dla każdego kryterium, w tym limity maksymalne.'
    return 'Nie udało się zapisać oceny. Spróbuj ponownie.'
  }

  return 'Nie udało się zapisać oceny. Spróbuj ponownie.'
}

export function getLeaderboardErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    if (error instanceof ApiError && error.status === 403)
      return 'Results are not visible to participants yet.'
    return 'Could not load the leaderboard. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.status === 403) return 'Wyniki nie są jeszcze widoczne dla uczestników.'
    return 'Nie udało się pobrać rankingu. Spróbuj ponownie.'
  }

  return 'Nie udało się pobrać rankingu. Spróbuj ponownie.'
}

export function getCastVoteErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError) {
      if (error.status === 401) return 'Sign in again and retry.'
      if (error.errorCode === 'CANNOT_VOTE_FOR_OWN_TEAM')
        return 'You cannot vote for your own team.'
      if (error.errorCode === 'VOTING_NOT_OPEN') return 'Voting is not open.'
      if (error.status === 403) return 'You do not have permission to vote.'
    }
    return 'Could not cast your vote. Try again.'
  }
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
    if (error.errorCode === 'CANNOT_VOTE_FOR_OWN_TEAM')
      return 'Nie możesz głosować na własną drużynę.'
    if (error.errorCode === 'VOTING_NOT_OPEN') return 'Głosowanie nie jest otwarte.'
    if (error.status === 403) return 'Nie masz uprawnień do głosowania.'
    return 'Nie udało się oddać głosu. Spróbuj ponownie.'
  }
  return 'Nie udało się oddać głosu. Spróbuj ponownie.'
}

export function getRetractVoteErrorMessage(error: unknown, language: Language = 'pl'): string {
  if (language === 'en') {
    if (error instanceof ApiError && error.status === 401) return 'Sign in again and retry.'
    return 'Could not retract your vote. Try again.'
  }
  if (error instanceof ApiError && error.status === 401)
    return 'Zaloguj się ponownie i spróbuj jeszcze raz.'
  return 'Nie udało się wycofać głosu. Spróbuj ponownie.'
}
