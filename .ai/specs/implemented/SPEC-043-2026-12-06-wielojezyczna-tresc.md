# SPEC-043: Wielojęzyczna treść dynamiczna (artykuły, kategorie, harmonogram)

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Interfejs jest dwujęzyczny (PL/EN, SPEC-023 + i18n frontend), ale **treści tworzone przez organizatora** — artykuły (SPEC-030), kategorie (SPEC-032), harmonogram (SPEC-037) — są jednolinijkowe. Na wydarzeniach międzynarodowych organizator pisze po angielsku i polscy uczestnicy dostają treść w obcym języku (lub odwrotnie).

## Proponowane rozwiązanie

- Modele pól tekstowych jako **słownik tłumaczeń**: kolumna JSONB `title_i18n`/`content_i18n`/`description_i18n` typu `{ "pl": "...", "en": "..." }` z migracją danych (istniejące wartości → `{ "pl": wartość, "en": wartość }`).
- Zasada fallback: brak tłumaczenia w języku użytkownika → pierwszy dostępny język (deterministycznie: `pl` → `en`).
- API: nagłówek/param `lang` na endpointach odczytu (`Accept-Language: pl|en` lub `?lang=`), domyślnie preferencja profilu użytkownika (`User.language`); zapis (manager) przyjmuje obie wersje naraz (formularz z dwoma zakładkami PL/EN) albo jedną — brakująca wersja dziedziczy po fallbacku.
- Walidacja: co najmniej jeden język niepusty.
- Frontend: formularze z przełącznikiem PL/EN (Tabs), render wybiera wersję wg `useTranslation().language` z fallbackiem; Badge „brak tłumaczenia PL/EN" w panelu managera.

## Zakres

**W zakresie:** migracja 3 tabel (artykuły, kategorie, harmonogram), serwisy/schemy (lang resolve), formularze managera, testy (fallback, migracja danych).
**Poza zakresem:** więcej języków niż PL/EN (struktura je jednak obsługuje), automatyczne tłumaczenie AI, treści generowane przez uczestników (zgłoszenia).

## Wpływ

- Backend: migracja JSONB z backfillem, `resolve_localized()` helper w common, serwisy odczytu.
- Frontend: formularze (tabs PL/EN), komponent `LocalizedText` z fallbackiem.

## Alternatywy rozważane

- Osobne wiersze per język (tabela tłumaczeń) — odrzucone: 3x JOIN przy każdym odczycie i skomplikowany upsert; JSONB z fallbackiem jest prosty i wystarczający dla 2 języków.

## Changelog

- 2026-12-06 — utworzono spec
