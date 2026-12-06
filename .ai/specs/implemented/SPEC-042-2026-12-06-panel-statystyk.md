# SPEC-042: Panel statystyk organizatora

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Organizator prowadzi hackathon „na ślepo": dane są w bazie (zgłoszenia z statusami, obecności QR, zgłoszenia konkursowe, oceny), ale nie ma ich agregacji. Pytania typu „ile osób potwierdziło obecność vs zaakceptowanych", „ile drużyn wysłało rozwiązania", „które kategorie cieszą się największym zainteresowaniem" wymagają ręcznych eksportów CSV (PR #210) i arkusza.

## Proponowane rozwiązanie

- `GET /api/hackathons/{id}/stats` (manager): jedna odpowiedź z preagregowanymi licznikami:
  - rejestracje: total / pending / accepted / rejected / withdrawn + krzywa dzienna (data → count, 14 dni do przodu/wstecz od dzisiaj),
  - obecności: checked_in / accepted (procent),
  - drużyny: total, pełne vs z miejscami, średni rozmiar,
  - konkursy: per kategoria — zgłoszenia, ocenione, średnia ocen, głosy (po SPEC-039),
  - zadania: per zadanie — submissions, ocenione,
  - zasoby: przypisane / odbane.
- Cache Redis 60s (wzorzec listy hackathonów), invalidacja przy zapisie niepotrzebna (spójność eventual wystarczy).
- Frontend: zakładka „Statystyki" dla managera w `HackathonDetailsPage` — karty KPI (liczby), mini wykresy bez biblioteki (CSS-owe słupki — zero zależności) lub `recharts` (decyzja: **CSS słupki**, zgodnie z „bez zbędnych deps").
- Skalowanie: wszystkie zliczenia po stronie SQL (count/group by), brak pobierania rekordów.

## Zakres

**W zakresie:** endpoint + serwis statystyk, testy (dane kontrolowane), frontend z zakładką.
**Poza zakresem:** eksort PDF statystyk, statystyki globalne cross-hackathon (admin), wykresy czasowe realtime.

## Wpływ

- Backend: nowy moduł zapytań agregujących (read-only), brak migracji.
- Frontend: komponenty KPI cards + barcharty.

## Alternatywy rozważane

- Metabase/Grafana — odrzucone: dodatkowa infrastruktura i kontekst; statystyki są proste i powinny być w aplikacji.

## Changelog

- 2026-12-06 — utworzono spec
