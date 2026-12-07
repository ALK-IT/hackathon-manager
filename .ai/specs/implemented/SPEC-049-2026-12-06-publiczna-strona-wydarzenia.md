# SPEC-049: Publiczna strona wydarzenia (rozbudowa widoku szczegółów)

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

`GET /hackathons` i `GET /hackathons/{id}` są już publiczne (optional auth), ale strona szczegółów dla niezalogowanych jest wybrakowana: agenda, artykuły i kategorie konkursowe wymagają auth (401), więc osoba bez konta (partner, sponsor, kandydat) widzi tylko pustą szkieletową kartę. Nie da się podzielić linkiem pokazującym program wydarzenia.

## Proponowane rozwiązanie

- **Backend — publiczne read-only warianty istniejących endpointów** (optional auth, bez danych prywatnych):
  - `GET /hackathons/{id}/schedule` — publiczne (bez signups_count per user, bez capacity; title/description resolve per Accept-Language — SPEC-043 za darmo),
  - `GET /hackathons/{id}/articles` — tylko `is_published=true`,
  - `GET /hackathons/{id}/competition-categories` — tylko kategorie z `visible_from <= now` (bez zgłoszeń/leaderboard — te zostają za auth),
  - ICS (`schedule.ics`) — publiczny (już tylko dane harmonogramu).
  - Gating wariantu: ten sam path, `get_optional_current_user`; gdy anonim → filtracja pól (response bez `signups_count`, bez `mine`). Wymaga przeglądu serwisów pod kątem wycieku danych (audyt pól per endpoint).
- **Frontend — rozbudowa HackathonDetailsPage**: wykrycie braku sesji → tryb publiczny: sekcje Agenda, Aktualności (artykuły), Kategorie; ukryte: zapisy, zgłoszenia, jury, stats, drużyny. CTA „Zarejestruj się" (istniejący przepływ rejestracji) zamiast zakładek managera/uczestnika. Banner „Podgląd publiczny".
- Brak migracji.

## Zakres

**W zakresie:** przegląd i adaptacja endpointów odczytu (schedule/articles/categories/ics) do optional auth z filtrowaniem, tryb publiczny FE, testy (dane prywatne niedostępne anonimowo — negatywne asercje).
**Poza zakresem:** SEO/OG meta tags, publiczna lista hackathonów z paginacją SEO, wersja PL/EN strony publicznej poza istniejącym i18n, statystyki publiczne.

## Wpływ

- Backend: schedule/articles/competition routery i serwisy (gating danych).
- Frontend: HackathonDetailsPage + komponenty sekcji publicznych.

## Alternatywy rozważane

- Osobne `/public/*` endpointy — odrzucone: duplikacja schematów i serwisów; optional auth w istniejących ścieżkach jest mniejszą deltą.

## Changelog

- 2026-12-06 — utworzono spec
