SUPPORTED_LANGUAGES = ("pl", "en")
DEFAULT_LANGUAGE = "pl"


def normalize_language(value: str | None) -> str:
    normalized = (value or "").strip().lower()
    for code in SUPPORTED_LANGUAGES:
        if normalized.startswith(code):
            return code
    return DEFAULT_LANGUAGE


def resolve_localized(i18n: dict[str, str] | None, fallback: str, lang: str) -> str:
    if i18n:
        value = i18n.get(lang)
        if value:
            return value
        for code in SUPPORTED_LANGUAGES:
            value = i18n.get(code)
            if value:
                return value
    return fallback
