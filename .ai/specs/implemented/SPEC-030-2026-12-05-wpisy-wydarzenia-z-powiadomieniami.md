# SPEC-030: Wpisy (artykuły) wydarzenia z powiadomieniami uczestników

**Status:** Zaimplementowany
**Data:** 2026-12-05
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Organizatorzy hackathonu nie mają dziś kanału komunikacji z uczestnikami wewnątrz aplikacji. Informacje typu zmiany harmonogramu, ogłoszenie mentorów, wyniki zadania czy linki do materiałów przekazywane są poza systemem (Discord/e-mail), co utrudwia uczestnikom śledzenie aktualności wydarzenia i nie zostawia śladu w aplikacji.

Potrzebujemy prostego **dziennika wpisów (artykułów) per hackathon**: administrator/właściciel wydarzenia dodaje wpisy, uczestnicy z zaakceptowanym zgłoszeniem przeglądają je w strefie wydarzenia, a publikacja wpisu generuje powiadomienie in-app dla uczestników.

## Proponowane rozwiązanie

Nowa funkcja backendowa `src/articles/` (wzorzec router/schema/model/repository/service jak w istniejących funkcjach) oraz frontendowa `frontend/src/features/articles/`.

### Model danych

Encja `Article` (tabela `articles`):

- `id` (PK), `public_id` (UUID, unikalny, indeks — wzorzec jak `Hackathon`),
- `hackathon_id` (FK → `hackathons.id`, ondelete CASCADE, indeks),
- `author_id` (FK → `users.id`, ondelete SET NULL, nullable),
- `title` (String(200), wymagane),
- `content` (Text, wymagane),
- `is_published` (Boolean, default `false`) — pozwala zapisać szkic bez powiadomień,
- `published_at` (DateTime(timezone=True), nullable),
- `created_at`, `updated_at` (DateTime(timezone=True), `server_default=func.now()` / auto-update).

Migracja Alembic: `articles` + indeksy na `hackathon_id` i `published_at` (lista po dacie malejąco).

### API

Prefiks `/api/hackathons/{hackathon_public_id}/articles` (kontekst wydarzenia jak w SPEC-010/017):

- `GET /articles` — lista opublikowanych wpisów. **Uczestnik** (zaakceptowane zgłoszenie) i **organizator/właściciel** widzą pełną listę; publicznie 403 (w odróżnieniu od strony hackathonu, wpisy są tylko dla społeczności wydarzenia).
- `POST /articles` — utworzenie wpisu; wymagany organizer/właściciel hackathonu (`RequireHackathonManager`, jak w `/attendance`).
- `GET /articles/{article_public_id}` — szczegóły wpisu; te same uprawnienia co lista.
- `PATCH /articles/{article_public_id}` — edycja (tytuł/treść); organizer/właściciel.
- `DELETE /articles/{article_public_id}` — miękkie usunięcie (`is_deleted`, wzorzec `Hackathon`); organizer/właściciel.
- Opcjonalnie (poza MVP jeśli wydłuży zakres): `POST` z `{ publish: false }` = szkic, `PATCH` z `{ is_published: true }` = publikacja z powiadomieniami.

### Powiadomienia

Przy **publikacji** wpisu (tworzenie z `is_published=true` lub pierwszy przełączeni ze szkicu) serwis wysyła powiadomienia in-app (istniejący moduł `notifications`, SPEC-021, wzorzec `notify_status_changed` z `registration/status_notifications.py`):

- odbiorcy: wszyscy uczestnicy ze statusem zgłoszenia `accepted` dla danego hackathonu (jedna transakcja, batch insert),
- `kind = "article_published"`, `title` = tytuł wpisu (skrócony do 255 znaków), `message` =Lead wpisu lub `title`, `target_url = /hackathons/{public_id}?article={article_public_id}`,
- ponowna publikacja/edycja już opublikowanego wpisu **nie** generuje nowych powiadomień (idempotentność publikacji).

### Frontend

- **Uczestnik** — nowa zakładka „Aktualności" w strefie uczestnika (`ParticipantAreaPage`, tabpanel obok istniejących) + sekcja/zakładka na stronie szczegółów hackathonu dla uczestników: lista kart wpisów (tytuł, data, skrót treści) z rozwinięciem treści; styl design-systemu (Card, Badge).
- **Organizator** — panel zarządzania wpisami (lista + formularz dodawania/edycji, usuwanie z potwierdzeniem) w widoku organizatora wydarzenia (np. zakładka w `HackathonDetailsPage` dla managera), `Button`/`Input`/`Textarea` z ui.
- Dzwoneczek powiadomień (`NotificationBell`) obsługuje nowy `kind` bez zmian (prezentacja generyczna); opcjonalnie dedykowana ikona/etykieta dla `article_published`.

## Zakres

**W zakresie:**
- Backend: encja + migracja Alembic, CRUD API z uprawnieniami (organizator/właściciel — zapis; uczestnik accepted — odczyt), batch powiadomień przy publikacji, testy jednostkowe serwisu (uprawnienia, idempotentność publikacji, zasięg powiadomień).
- Frontend: feature `articles` (API client, lista/detale dla uczestnika, panel CRUD dla organizatora), integracja zakładek, i18n PL/EN, testy RTL kluczowych komponentów.
- Aktualizacja README/API docs (OpenAPI generowane automatycznie).

**Poza zakresem:**
- E-mail/ push poza aplikacją (istniejący moduł SMTP można dodać w osobnym specu),
- komentarze/reakcje pod wpisami, edytor rich-text (zwykły Textarea + newline),
- załączniki obrazków/plików,
- widoczność wpisów dla niezalogowanych / niezaakceptowanych uczestników,
- paginacja listy wpisów (do dodania wg wzorca SPEC-029, gdy liczba wpisów to uzasadni).

## Wpływ

- **Frontend:** nowa funkcja `features/articles/` (api/, components/, pages/), modyfikacja `ParticipantAreaPage` (zakładka „Aktualności") i `HackathonDetailsPage`/widoku organizatora (panel wpisów); i18n.
- **Backend:** nowa funkcja `src/articles/` (models/schemas/repository/service/router), migracja Alembic, rozszerzenie `notifications` o wywołanie z serwisu artykułów (bez zmian schematu powiadomień — `kind` już jest String).
- **Baza danych / API:** nowa tabela `articles`; nowe endpointy pod `/api/hackathons/{id}/articles`; brak zmian w istniejących tabelach.

## Alternatywy rozważane

- **Reużycie `Notification` jako nośnika treści** — odrzucone: powiadomienia są krótkie, nieutworzone do dłuższych treści i kasowane/oznaczane jako przeczytane; wpisy muszą być trwałe i przeglądalne jako lista.
- **Osobny mikroserwis blogowy** — odrzucone jako overkill dla monolitu FastAPI.
- **Kanał w systemie zasobów (SPEC-010)** — odrzucone: zasoby służą dystrybucji sekretów/URL-i, nie komunikacji; mieszanie kontekstów utrudniłoby uprawnienia.

## Changelog

- 2026-12-05 — utworzono spec
