# SPEC-047: Kolejka rezerwowa na warsztaty (waitlist)

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

SPEC-041 zrealizował zapisy z limitem miejsc, ale pełny warsztat = twarda odmowa (409 SCHEDULE_ITEM_FULL). Uczestnik nie ma opcji „powiadom mnie jak się zwolni", a organizator traci uczestników przy no-showach.

## Proponowane rozwiązanie

- Rozszerzenie `ScheduleSignup` o `status: signed_up | waitlisted` + `position` (int, wyliczane per item).
- Pełny warsztat → zapis do waitlisty (201), odpowiedź zawiera `status: waitlisted`, `position`.
- `DELETE signup` (wypis) → auto-promocja pierwszego z waitlisty (FOR UPDATE na min position) → notyfikacja in-app `schedule_item_added`? NIE — nowy kind `signup_promoted` (dopisać do preferencji SPEC-040) + opcjonalny e-mail.
- UI: „Zapisz się" → gdy pełne: „Dołącz do kolejki (pozycja X)"; badge „Kolejka 3/5" na karcie; manager widzi waitlistę w dialogu zapisów.

## Zakres

**W zakresie:** migracja 0039 (kolumny status/position), promocja transakcyjna, nowy kind notyfikacji + preferencja, UI (kolejka + dialog managera), testy (promocja pod concurrency, kolejność FIFO).
**Poza zakresem:** priorytety w kolejce, rezerwacja时间-slots, waitlist na całe hackathony (capacity wdrożone osobno).

## Wpływ

- Backend: schedule moduł, notifications (nowy kind w preferencjach — migracja słownika, nie schemy).
- Frontend: ScheduleTimeline + dialog zapisów.

## Alternatywy rozważane

- Osobna encja `WaitlistEntry` — odrzucone: waitlist to signup z innym statusem; jedna encja = prostsze promocje.

## Changelog

- 2026-12-06 — utworzono spec
