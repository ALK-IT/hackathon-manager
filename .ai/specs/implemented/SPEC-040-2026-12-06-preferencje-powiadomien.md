# SPEC-040: Preferencje powiadomień użytkownika

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

System notyfikacji rośnie: statusy zgłoszeń (SPEC-021), wpisy (SPEC-030), kategorie (SPEC-032), zmiany drużyny (SPEC-035), harmonogram (SPEC-037), kanał e-mail (SPEC-034). Wszystkie kanały są **always-on** — użytkownik nie może zrezygnować z e-maili o wpisach, zachowując powiadomienia o statusie zgłoszenia. Brak opt-out to szybki sposób na wypalenie skrzynki i ignorowanie wszystkich kanałów.

## Proponowane rozwiązanie

- Encja `NotificationPreference` (user_id PK, per typ zdarzenia): `in_app: bool`, `email: bool`, z domyślnymi wartościami per typ:
  - `registration_status_changed`: in-app true, email true (krytyczne),
  - `article_published`: in-app true, email true,
  - `competition_category_published`: in-app true, email false,
  - `team_changed`: in-app true, email false,
  - `schedule_item_added`: in-app true, email false.
- API: `GET/PATCH /api/auth/me/notification-preferences` (schema per typ, `extra=forbid`).
- Gate w wysyłkach: serwis in-app i kanał e-mail konsultują preferencję odbiorcy **przed** wysłaniem (batch: filtrowanie user_ids/emails po preferencji).
- Frontend: sekcja w `ProfileSettingsPage` — przełączniki per typ × kanał (checkboxy w tabeli), zapis przez PATCH.

## Zakres

**W przypadku backendu:** encja + migracja, serwis preferencji z cache w pamięci (żądanie per wysyłka bez cache'a — N zapytań na publikację jest nieakceptowalne dla duzych eventów; cache 60s), endpointy, testy (respektowanie opt-out w batchu).
**Poza zakresem:** digest godzinowy e-maili, granularność per hackathon, Web Push.

## Wpływ

- Backend: migracja, modyfikacje `NotificationService` i handlerów e-mail (filtracja odbiorców).
- Frontend: ustawienia profilu.

## Alternatywy rozważane

- Globalne wyłączenie kanału — odrzucone: typy powiadomień mają różną wagę (status zgłoszenia ≠ wpis); per-typ daje użytkownikowi realną kontrolę.

## Changelog

- 2026-12-06 — utworzono spec
