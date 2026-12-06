import { useEffect, useId, useState } from 'react'
import { Alert } from '../../../components/ui'
import { FormField } from '../../auth/components/FormField'
import { searchCoOrganizerCandidates } from '../api/hackathonsApi'
import type { UserSummary } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'

interface CoOrganizerAutocompleteProps {
  hackathonPublicId: string
  query: string
  selectedCandidate: UserSummary | null
  error?: string
  onQueryChange: (query: string) => void
  onCandidateSelect: (candidate: UserSummary) => void
}

export function CoOrganizerAutocomplete({
  hackathonPublicId,
  query,
  selectedCandidate,
  error,
  onQueryChange,
  onCandidateSelect,
}: CoOrganizerAutocompleteProps) {
  const { language, t } = useTranslation()
  const inputId = useId()
  const candidatesId = `${inputId}-candidates`
  const [candidates, setCandidates] = useState<UserSummary[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  useEffect(() => {
    const normalizedQuery = query.trim()
    if (normalizedQuery.length < 2 || selectedCandidate?.name === query) {
      setCandidates([])
      setSearchError(null)
      setIsSearching(false)
      return
    }

    const controller = new AbortController()
    const timeoutId = window.setTimeout(async () => {
      setIsSearching(true)
      setSearchError(null)

      try {
        const results = await searchCoOrganizerCandidates(
          hackathonPublicId,
          normalizedQuery,
          controller.signal,
        )
        setCandidates(results)
      } catch (requestError) {
        if (requestError instanceof Error && requestError.name === 'AbortError') return
        setCandidates([])
        setSearchError(language === 'en' ? 'Could not search for users.' : 'Nie udało się wyszukać użytkowników.')
      } finally {
        if (!controller.signal.aborted) setIsSearching(false)
      }
    }, 300)

    return () => {
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [hackathonPublicId, language, query, selectedCandidate])

  return (
    <>
      <FormField
        id={inputId}
        label={t.userName}
        value={query}
        error={error}
        placeholder={t.userSearchPlaceholder}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-controls={candidatesId}
        aria-expanded={candidates.length > 0}
        required
        onChange={(event) => onQueryChange(event.target.value)}
      />
      {isSearching && <p role="status" className="text-sm text-muted-foreground">{t.searching}</p>}
      {searchError && <Alert variant="error">{searchError}</Alert>}
      {candidates.length > 0 && (
        <ul id={candidatesId} className="grid gap-1 list-none rounded-md border border-border p-2" role="listbox">
          {candidates.map((candidate) => (
            <li key={candidate.public_id}>
              <button
                type="button"
                role="option"
                aria-selected={selectedCandidate?.public_id === candidate.public_id}
                className="w-full rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                onClick={() => {
                  onCandidateSelect(candidate)
                  setCandidates([])
                }}
              >
                {candidate.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
