# SPEC-048: Ankiety po wydarzeniu (feedback)

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Organizator nie dostaje feedbacku w ustrukturyzowanej formie: opinie lecą po Discordzie i mailach, bez agregacji. Po wydarzeniu brak danych do retrospektywy i raportu dla sponsorów.

## Proponowane rozwiązanie

- Encja `Survey` (hackathon_id, pytania JSONB — wzorzec `criteria` z kategorii konkursowych: `{question, type: scale_1_5 | text, required}`), encja `SurveyResponse` (survey_id, user_id, answers JSONB, unique user per survey).
- Okno wypełniania: od `end_date` hackathonu (lub ręcznie otwarte przez managera) do deadline; wypełniać mogą tylko accepted.
- Endpointy: CRUD survey (manager), `GET /me/surveys` + `POST /surveys/{id}/responses` (uczestnik, raz), `GET /surveys/{id}/results` (manager — agregacje: średnie per pytanie scale, liczby per odpowiedź tekstowa).
- Wyniki w panelu Statystyki (SPEC-042) jako nowa karta „Feedback" — tabele + słupki CSS.
- FE: formularz ankiety w strefie uczestnika, kreator prostego surveyu (manager, edycja pytań), widok wyników.

## Zakres

**W zakresie:** migracja 0040, endpointy, agregacje, kreator + formularz + wyniki, testy.
**Poza zakresem:** anonimowe odpowiedzi (user_id potrzebne do unique i gating accepted), ankiety w trakcie wydarzenia (pulse), eksport XLSX.

## Wpływ

- Backend: nowy moduł `surveys`, integracja z zakładką stats.
- Frontend: `features/surveys/` + rozszerzenie StatsPanel.

## Alternatywy rozważane

- Google Forms/Microsoft Forms — odrzucone: dane poza aplikacją, brak gating na accepted, brak agregacji w stats.

## Changelog

- 2026-12-06 — utworzono spec
