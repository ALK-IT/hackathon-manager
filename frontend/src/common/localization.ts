export type LocalizedLanguage = 'pl' | 'en'

export function resolveLocalizedText(
  language: LocalizedLanguage,
  base: string | null | undefined,
  english: string | null | undefined,
): string {
  if (language === 'en' && typeof english === 'string' && english.trim().length > 0) {
    return english
  }
  return base ?? ''
}

export function hasEnTranslation(
  base: string | null | undefined,
  english: string | null | undefined,
): boolean {
  if (typeof english !== 'string' || english.trim().length === 0) return false
  return english !== base
}
