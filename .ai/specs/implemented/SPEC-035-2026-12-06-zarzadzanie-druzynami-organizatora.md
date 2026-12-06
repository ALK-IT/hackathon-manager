# SPEC-035: Zarządzanie drużynami przez organizatora

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Drużynami można dziś zarządzać wyłącznie od strony uczestnika (SPEC-005, SPEC-031 — samodzielna zmiana drużyny po `join_code`). Organizator nie może: tworzyć drużyn z góry, przenosić uczestnika między drużynami, rozwiązać (usunąć) pustą drużynę ani zmienić nazwy drużyny — a to standardowe operacje przy przygotowaniu i przebiegu wydarzenia (np. przypadkowe zespoły, zmiany składów na prośbę uczestników).

## Proponowane rozwiązanie

- API (manager, przed `end_date` hackathonu):
  - `POST /api/hackathons/{id}/teams` — utworzenie drużyny (nazwa unikalna per hackathon),
  - `PATCH /api/hackathons/{id}/teams/{team_public_id}` — zmiana nazwy,
  - `DELETE /api/hackathons/{id}/teams/{team_public_id}` — tylko drużyna **bez** zgłoszeń/zasobów/rozwiązań (wzorzec kasowania z SPEC-031),
  - `POST /api/hackathons/{id}/teams/{team_public_id}/members` — przeniesienie uczestnika (body: `registration_public_id`; walidacje: status `accepted`, limit `max_team_size`, miejsce w drużynie docelowej; transakcja z blokadami wg wzorca SPEC-031 zmiany drużyny),
  - `DELETE .../members/{registration_public_id}` — wypięcie uczestnika (wraca do „Bez drużyny").
- Powiadomienie in-app do przeniesionego uczestnia (`kind="team_changed"`).
- Frontend: panel „Drużyny" dla organizatora w widoku wydarzenia — lista drużyn z liczbą miejsc, dodawanie, przenoszenie uczestników (select), usuwanie pustych; nie pokazywać `join_code` participantom innych drużyn.

## Zakres

**W zakresie:** backend + testy (uprawnienia, limity miejsc, równoległość blokad), frontend panelu, i18n.
**Poza zakresem:** automatyczne balansowanie składów, merge drużyn, historia zmian.

## Wpływ

- Backend: rozszerzenie `src/teams/` + `src/registration/`, brak migracji (relacje istnieją).
- Frontend: nowy komponent `TeamManagerPanel` + zakładka w widoku organizatora.

## Alternatywy rozważane

- Samo-service przez join_code w nieskończoność — odrzucone: nie pokrywa przypadków supportowych organizatora.

## Changelog

- 2026-12-06 — utworzono spec
