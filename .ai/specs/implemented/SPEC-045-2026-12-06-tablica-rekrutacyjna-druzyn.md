# SPEC-045: Tablica rekrutacyjna drużyn

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Uczestnicy bez drużyny widzą tylko własny join code. Dołączanie do obcej drużyny wymaga ręcznego kontaktu (Discord/mail) i przekazania kodu — organizator nie ma widoczności, a drużyny z wolnymi miejscami nie docierają do zainteresowanych.

## Proponowane rozwiązanie

- Encja `TeamApplication` (team_id, user_id unique, status `pending/accepted/declined`, message opcjonalny do 500 znaków).
- Uczestnik (accepted, bez drużyny lub z drużyną) przegląda drużyny hackathonu z liczbą wolnych miejsc (migracja: join z registrations, obliczane w query).
- Endpointy: `GET /hackathons/{id}/teams/board` (publiczne: nazwa, liczba miejsc, „rekrutuje" — flaga `recruiting: bool` na Team), `POST/DELETE /teams/{id}/applications` (kandydat), `GET/PATCH /teams/{id}/applications` (kapitan/manager: accept → dołączenie do drużyny przez istniejącą logikę team change + notyfikacja `team_changed`).
- Flag `Team.recruiting` (migracja) — kapitan włącza rekrutację; wyłączenie ukrywa z tablicy.

## Zakres

**W zakresie:** migracja (tabela + flaga), endpointy, logika accept→join, notyfikacje, tablica w strefie uczestnika, panel podań kapitana, testy.
**Poza zakresem:** awatar drużyny, tagi/stack technologiczny, zaproszenia od kapitana (kandydat inicjuje).

## Wpływ

- Backend: migracja 0037, moduł `teams` (rozszerzenie), gating na capacity/accepted.
- Frontend: `features/teams-board/`, panel w strefie uczestnika + widok kapitana.

## Alternatywy rozważane

- Open join (bez akceptacji kapitana) — odrzucone: kapitan traci kontrolę nad składem.
- Matchmaking automatyczny — odrzucone: poza zakresem, wymaga profilu kompetencji.

## Changelog

- 2026-12-06 — utworzono spec
- 2026-12-06 — implementacja: podania rozpatruje manager hackathonu (model danych nie ma koncepcji kapitana drużyny); zakładka/join code pozostają bez zmian
