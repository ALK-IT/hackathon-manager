# SPEC-041: Eksport harmonogramu do kalendarza (ICS) i zapisy na warsztaty

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Harmonogram (SPEC-037) żyje w aplikacji, ale uczestnicy żyją w kalendarzach (Google/Outlook) — bez eksportu ICS każdy punkt programu przepisują ręcznie. Dodatkowo punkty typu `workshop` mają **limit miejsc** (aula/zoom), a aplikacja nie zna pojemności ani zapisów — organizator prowadzi listy obecności w arkuszu.

## Proponowane rozwiązanie

**Część A — ICS:**
- `GET /api/hackathons/{id}/schedule.ics` — publiczny (dla zalogowanych) eksport wszystkich punktów: `VEVENT` per item (DTSTART/DTEND w UTC, SUMMARY=title, LOCATION=location, DESCRIPTION=description+kind), `X-WR-CALNAME` = nazwa hackathonu. Streaming/wzorzec `csv_streaming_response` (SPEC-210/PR).
- Link „Dodaj do kalendarza" w widoku harmonogramu.

**Część B — zapisy na punkty programu:**
- Kolumny na `schedule_items`: `capacity: int | null` (null = bez limitu), `registration_opens: bool` (default true).
- Encja `ScheduleSignup`: (item_id, user_id) unique, status `signed_up`; endpointy: `POST/DELETE /schedule/{item}/signup` (uczestnik `accepted`), `GET /schedule/{item}/signups` (manager), licznik `signups_count` w response listy.
- Walidacje: limit miejsc (409 `SCHEDULE_ITEM_FULL`), anulowanie do `starts_at`, duplikat = 409.
- Frontend: w karcie punktu przycisk „Zapisz się"/„Wypisz się" + licznik `X/Y miejsc`; manager widzi listę zapisów.

## Zakres

**W zakresie:** ICS (backend+frontend), signupy z limitem (backend+frontend), migracja, testy.
**Poza zakresem:** kolejka rezerwowa (waitlist), płatne warsztaty, recurring events.

## Wpływ

- Backend: migracja (kolumny + tabela `schedule_signups`), generator ICS (bez zależności — rfc5545 ręcznie lub `icalendar` lib), serwisy.
- Frontend: ScheduleTimeline/ManagerPanel.

## Alternatywy rozważane

- Google Calendar API per user — odrzucone: wymaga OAuth per uczestnik; ICS działa z każdym kalendarzem bez autoryzacji.

## Changelog

- 2026-12-06 — utworzono spec
