import { describe, expect, it } from 'vitest'
import { hasEnTranslation, resolveLocalizedText } from './localization'

describe('resolveLocalizedText', () => {
  it('returns the English value when language is en and it is present', () => {
    expect(resolveLocalizedText('en', 'Otwarcie', 'Opening')).toBe('Opening')
  })

  it('falls back to the base value when the EN value is missing', () => {
    expect(resolveLocalizedText('en', 'Otwarcie', null)).toBe('Otwarcie')
    expect(resolveLocalizedText('en', 'Otwarcie', undefined)).toBe('Otwarcie')
    expect(resolveLocalizedText('en', 'Otwarcie', '   ')).toBe('Otwarcie')
  })

  it('returns the base value when language is pl', () => {
    expect(resolveLocalizedText('pl', 'Otwarcie', 'Opening')).toBe('Otwarcie')
  })

  it('handles a missing base value', () => {
    expect(resolveLocalizedText('en', null, null)).toBe('')
  })
})

describe('hasEnTranslation', () => {
  it('is false when the EN value is missing or equal to the base', () => {
    expect(hasEnTranslation('Otwarcie', null)).toBe(false)
    expect(hasEnTranslation('Otwarcie', 'Otwarcie')).toBe(false)
    expect(hasEnTranslation('Otwarcie', '  ')).toBe(false)
  })

  it('is true when a distinct EN value exists', () => {
    expect(hasEnTranslation('Otwarcie', 'Opening')).toBe(true)
  })
})
