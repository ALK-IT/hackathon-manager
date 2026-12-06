# SPEC-033: Ocena zgłoszeń konkursowych wg kryteriów kategorii

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Kategorie konkursowe (SPEC-032) mają własne kryteria (`criteria` JSONB) i przyjmują zgłoszenia drużyn (`CompetitionEntry`), ale **nie ma mechanizmu oceniania** tych zgłoszeń. Jury ocenia dziś poza systemem, więc wyniki nie są audytowalne ani widoczne dla uczestników. To celowe domknięcie pętli: kryteria → zgłoszenie → ocena → wyniki.

## Proponowane rozwiązanie

- Ocena zgłoszenia (`CompetitionEntry`) przez organizatora/współorganizatora **po `submission_deadline`** kategorii (wzorzec: `TaskSubmissionEvaluation` z `hackathon_tasks`).
- Pola na encji `CompetitionEntry`: `criterion_scores` (JSONB), `score` (Numeric), `feedback` (Text, nullable), `evaluated_at`, `evaluated_by_id` — struktura 1:1 z ocenami zadań.
- Walidacja: każde kryterium kategorii ocenione dokładnie raz, `points <= max_points` (`InvalidCriterionScoresError` wzorcem z zadań).
- API: `PATCH /api/hackathons/{id}/competition-categories/{cid}/entries/{eid}/evaluation` (manager) + `GET .../entries/mine` rozszerzone o `evaluation` dla uczestnika.
- Ranking kategorii: `GET .../competition-categories/{cid}/leaderboard` — widoczny dla managera zawsze, dla uczestników po zakończeniu hackathonu (flaga `results_visible` na kategorii, domyślnie false).

## Zakres

**W zakresie:** backend (walidacja kryteriów, endpointy, testy), frontend (formularz oceny w panelu organizatora — wzorzem `EvaluationForm`; widok wyników dla uczestnika).
**Poza zakresem:** ocena przez zewnętrznych jurorów (konta gości), komentarze publiczne, eksport rankingów.

## Wpływ

- Backend: rozszerzenie `src/competition/` + migracja kolumn na `competition_entries`.
- Frontend: `CompetitionManagerPanel` (ocena), `CompetitionParticipantPanel` (wyniki).

## Alternatywy rozważane

- Reużycie tabeli ocen zadań — odrzucone: inny kontekst (kategoria vs zadanie), wymagałoby dyskryminatora.

## Changelog

- 2026-12-06 — utworzono spec
