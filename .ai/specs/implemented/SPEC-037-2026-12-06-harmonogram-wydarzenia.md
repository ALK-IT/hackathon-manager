# SPEC-037: Harmonogram (agenda) wydarzenia

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Hackathon to gęsty ciąg punktów programu (otwarcie, webinary mentorów, checkpointy, prezentacje, ogłoszenie wyników), ale w aplikacji jedyną informacją czasową jest `start_date`/`end_date` i odliczanie (SPEC-018). Organizator nie opublikuje agendy, a uczestnik nie widzi „co i o której" — komunikacja sprowadza się do wpisów (SPEC-030), które nie mają struktury czasowej.

## Proponowane rozwiązanie

- Encja `ScheduleItem` (tabela `schedule_items`): `hackathon_id` (FK CASCADE), `title` (String 200), `description` (Text), `starts_at`, `ends_at` (DateTime TZ, `ends_at > starts_at`, w obrębie okna hackathonu), `location` (String 200, nullable — „Aula / online / Discord #general"), `kind` (enum: `talk|workshop|checkpoint|meal|other`), `created_at/updated_at`.
- API (wzorzec SPEC-032): `GET` publiczne w obrębie strony hackathonu (widoczne dla wszystkich zalogowanych, jak szczegóły hackathonu), CRUD managera; porządek po `starts_at`.
- Frontend: sekcja/zakładka „Harmonogram" na stronie szczegółów — pionowa oś czasu (grupowanie po dniach, Badge `kind`, element w toku podświetlony), formularz w widoku organizatora.
- Powiadomienie in-app przy utworzeniu elementu agendy — analogicznie do SPEC-030 (bez e-maila; kanał e-mail czeka na SPEC-034).

## Zakres

**W zakresie:** backend + migracja `0029_create_schedule_items`, frontend (timeline + panel), testy obu stron.
**Poza zakresem:** kalendarze ICS/Google Calendar (follow-up), zapisy na warsztaty (capacity per agenda item — osobny spec), strefy czasowe per użytkownik.

## Wpływ

- Backend: nowa funkcja `src/schedule/`, migracja.
- Frontend: nowa funkcja `features/schedule/`, integracja ze stroną szczegółów hackathonu.

## Alternatywy rozważane

- Agenda jako wpisy z tagiem — odrzucone: brak struktury (sortowanie, okna czasowe, lokalizacja), nie da się grupować/renderować osi czasu.
- Zewnętrzny kalendarz (link do Google Cal) — odrzucony jako primary: rozproszone źródło prawdy, brak powiadomień in-app.

## Changelog

- 2026-12-06 — utworzono spec
