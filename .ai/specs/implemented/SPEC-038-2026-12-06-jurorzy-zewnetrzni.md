# SPEC-038: Konta jurorów zewnętrznych z delegowanym ocenianiem

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Oceny zgłoszeń konkursowych (SPEC-033) i rozwiązań zadań może wystawiać wyłącznie organizator/współorganizator. W realnych hackathonach jury to **zewnętrzni eksperci** (mentorzy, sponsorzy), którzy nie mogą dostać pełnych uprawnień organizatora (wgląd w zgłoszenia, drużyny, oceny kolegów). Dziś musieliby dostać rolę admina/co-organizatora — overshoot uprawnień.

## Proponowane rozwiązanie

- Nowa rola użytkownika `JUROR` albo (preferowane, bez migracji ról) **zapotroszenie jurora per hackathon**: encja `HackathonJuror` (hackathon_id, user_id, unique per para) + zaproszenie e-mailem z linkiem (wzorzec verify-email z SPEC-014).
- Organizator w panelu konkursów dodaje jurorów do kategorii: `JurorAssignment` (juror_id, category_id, unique) — juror widzi wyłącznie przypisane kategorie i ich zgłoszenia (bez github_url innych drużyn poza ocenianą? — github_url widoczny, to przedmiot oceny).
- Endpoint oceny akceptuje jurora jako oceniającego (obok managera); `evaluated_by` rozróżnia źródło.
- Ograniczenia: juror nie widzi panelu organizatora, drużyn, zgłoszeń rejestracyjnych ani ocen innych jurorów (opcja `jury_blind`: średnia/suma bez autorów — do decyzji, domyślnie widoczność ocen tylko własnych).
- Frontend: widok jurora „Moje kategorie" (lista + zgłoszenia + formularz oceny), organizator: zarządzanie jurorami per kategoria.

## Zakres

**W zakresie:** backend (encje, zaproszenia e-mail, uprawnienia oceny, testy), frontend (widok jurora + panel zaproszeń), i18n.
**Poza zakresem:** ocena anonymous'owa bez konta (link magiczny), komentarze publiczne, płatności honorariów.

## Wpływ

- Backend: nowe tabele `hackathon_jurors`, `juror_assignments` (migracja), rozszerzenie `can_evaluate` w competition/task services, e-mail zaproszenia.
- Frontend: routing `jury` (ProtectedRoute + juror check), nowe komponenty.

## Alternatywy rozważane

- Rola globalna `JUROR` — odrzucona: uprawnienia jurora są zawsze per hackathon/kategoria, globalna rola wymuszałaby dodatkowe mapowania.

## Changelog

- 2026-12-06 — utworzono spec
