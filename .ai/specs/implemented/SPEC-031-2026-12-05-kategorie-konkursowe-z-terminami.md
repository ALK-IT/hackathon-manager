# SPEC-031: Kategorie konkursowe hackathonu z terminami zgłoszeń

**Status:** Zaimplementowany
**Data:** 2026-12-05
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Hackathony często prowadzą kilka równoległych konkursów (np. „Best Use of AI", „Best Design", „Community Choice"). W obecnym modelu zadania (`HackathonTask`) mają kryteria, ale nie ma pojęcia **kategorii konkursowej**: nie da się zdefiniować osobnych tracków konkursowych, z których każdy ma własne kryteria i własny termin nadsyłania zgłoszeń, ani zbierać zgłoszeń drużyn bezpośrednio do kategorii (jedyną ścieżką są zgłoszenia rozwiązań do zadań).

Potrzebujemy: administrator/właściciel wydarzenia definiuje **wiele kategorii konkursowych** per hackathon; każda kategoria ma **własne kryteria oceny** i **własny deadline zgłoszeń**; uczestnicy (drużyny) wysyłają **zgłoszenie konkursowe** do kategorii do wskazanego czasu.

## Proponowane rozwiązanie

Nowa funkcja backendowa `src/competition/` (wzorzec router/schema/model/repository/service jak `hackathon_tasks`) oraz frontendowa `frontend/src/features/competition/`.

### Model danych

Encja `CompetitionCategory` (tabela `competition_categories`):

- `id` (PK), `public_id` (UUID, unikalny, indeks),
- `hackathon_id` (FK → `hackathons.id`, CASCADE),
- `name` (String(200), wymagane, unikalne w ramach hackathonu),
- `description` (Text, default ""),
- `criteria` (JSONB, default `[]`) — **odrębne kryteria per kategoria** (wzorzec `TaskCriterion`: `name`, `description`, `max_points`),
- `visible_from` (DateTime(timezone=True), default `hackathon.start_date`) — kiedy kategoria jest widoczna dla uczestników,
- `submission_deadline` (DateTime(timezone=True), wymagane, **< hackathon.end_date**) — „wskazany czas", do którego można wysyłać zgłoszenia,
- `created_at`, `updated_at`.

Encja `CompetitionEntry` (tabela `competition_entries`):

- `id` (PK), `public_id` (UUID, unikalny),
- `category_id` (FK → `competition_categories.id`, CASCADE),
- `team_id` (FK → `teams.id`, CASCADE) — **Unique(category_id, team_id)**: jedno zgłoszenie drużyny na kategorię (nadpisywalne do deadline'u),
- `github_url` (String(500), wymagane — walidacja jak w `TaskSubmissionUpsert`),
- `submitted_by_id` (FK → `users.id`, SET NULL, nullable),
- `created_at`, `updated_at`.

Migracja Alembic `0028_create_competition_categories`.

### API

Prefiks `/api/hackathons/{hackathon_public_id}/competition-categories`:

- `GET ""` — lista kategorii; manager widzi wszystkie, uczestnik `accepted` tylko te z `visible_from <= now`; publicznie 403.
- `POST ""` — utworzenie (manager): `name`, `description?`, `criteria`, `visible_from?`, `submission_deadline`.
- `PATCH "/{category_public_id}"` — edycja (manager). Niedozwolone: przesunięcie `submission_deadline` przed już istniejące zgłoszenia — dozwolone (deadline to warunek nowych zgłoszeń, nie walidacja istniejących).
- `DELETE "/{category_public_id}"` — twarde usunięcie kategorii wraz ze zgłoszeniami (CASCADE; kategorie są lekkie, bez miękkiego delete).
- `POST "/{category_public_id}/entries"` — upsert zgłoszenia drużyny (uczestnik `accepted` z drużyną, `now < submission_deadline`); treść: `github_url`; nadpisanie istniejącego zgłoszenia dozwolone do deadline'u. Błędy: `REGISTRATION_NOT_ACCEPTED`, `TEAM_REQUIRED_FOR_SUBMISSION`, `SUBMISSION_DEADLINE_PASSED`.
- `GET "/{category_public_id}/entries"` — lista zgłoszeń (manager).
- `GET "/{category_public_id}/entries/mine"` — zgłoszenie drużyny uczestnika (uczestnik `accepted`).

Nowe kody błędów: `COMPETITION_ERROR`, `COMPETITION_CATEGORY_NOT_FOUND`, `COMPETITION_CATEGORY_PERMISSION_DENIED`, `COMPETITION_CATEGORY_NAME_TAKEN`, `SUBMISSION_DEADLINE_PASSED`, `INVALID_SUBMISSION_DEADLINE`.

### Frontend

- **Organizator** — panel „Konkursy" (zakładka w `HackathonDetailsPage` tylko dla managera, wzorzem zakładki Aktualności): lista kategorii (nazwa, deadline, liczba kryteriów), formularz dodawania/edycji (nazwa, opis, deadline, edytor kryteriów — wzorzec `HackathonTaskManager`), usuwanie z potwierdzeniem, podgląd zgłoszeń per kategoria (drużyna + link).
- **Uczestnik** — zakładka „Konkursy" w `ParticipantAreaPage`: lista widocznych kategorii (kryteria rozwijane, deadline z licznikiem czasu), formularz zgłoszenia (github_url) + informacja o istniejącym zgłoszeniu drużyny i możliwości jego nadpisania do deadline'u.
- i18n PL/EN, testy RTL kluczowych komponentów.

## Zakres

**W zakresie:**
- Backend: 2 encje + migracja, API wg sekcji wyżej, walidacje (deadline < end_date hackathonu, github_url, unikalna nazwa kategorii per hackathon), testy endpointów (uprawnienia, deadline, upsert, unikalność nazwy).
- Frontend: feature `competition/` (api/, components/ integration z zakładkami), i18n, testy.
- Powiadomienia: brak (nie było wymagania) — opcjonalny follow-up w stylu SPEC-030.

**Poza zakresem:**
- Ocena zgłoszeń konkursowych wg kryteriów (ewaluacja zostaje przy zadaniach; jury ocenia offline / osobny spec),
- głosowania publiczne (Community Choice),
- załączniki plikowe (tylko GitHub URL),
- paginacja list zgłoszeń.

## Wpływ

- **Frontend:** nowa funkcja `features/competition/`, zakładki w `ParticipantAreaPage` i `HackathonDetailsPage`, i18n.
- **Backend:** nowa funkcja `src/competition/`, migracja `0028`, wpisy w `common/errors.py`, `api.py`, `all_models.py`, relacje w modelach `Hackathon` i `Team`.
- **Baza danych / API:** 2 nowe tabele + indeksy; nowe endpointy; brak zmian w istniejących tabelach.

## Alternatywy rozważane

- **Rozszerzenie `HackathonTask` o `category_id`** — odrzucone: miesza dwa pojęcia (zadanie do wykonania vs track konkursowy z własnym deadlinem) i wymagałoby migracji istniejących danych; kategorie konkursowe mają własny cykl życia niezależny od zadań.
- **Kategorie jako słownik globalny** — odrzucone: kategorie są per hackathon (własne kryteria i terminy), nie współdzielone między wydarzeniami.
- **Miękkie usuwanie kategorii** — odrzucone: kaskadowe CASCADE na zgłoszeniach jest spójne i prostsze; treść kategorii nie ma wartości archiwalnej (odróżnienie od `Hackathon`, gdzie soft-delete chroni cały event).

## Changelog

- 2026-12-05 — utworzono spec
