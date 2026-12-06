# SPEC-034: Kanał e-mail dla powiadomień o wpisach i konkursach

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Publikacja wpisu (SPEC-030) i publikacja/utworzenie kategorii konkursowej (SPEC-032) generują powiadomienia **tylko in-app**. Uczestnicy, którzy nie mają otwartej aplikacji, dowiadują się o ważnych komunikatach (zmiana harmonogramu, otwarcie konkursu) z opóźnieniem. Backend ma już moduł SMTP (`src/auth/email.py`, MailHog w dev, SPEC-014) używany przy statusach zgłoszeń — brakuje rozszerzenia na wpisy/kategorie.

## Proponowane rozwiązanie

- Wzorzem `RegistrationStatusChangedHandler` (`registration/status_notifications.py`): handler `before_commit` (in-app) + `after_commit` (e-mail, best-effort, błąd wysyłki tylko logowany).
- Zdarzenia: `ArticlePublished` (odbiorcy: uczestnicy `accepted`), `CompetitionCategoryPublished` (opcjonalnie, gdy pojawia się nowa widoczna kategoria).
- E-mail: template PL/EN (user ma `language` — SPEC-023), tytuł wpisu/kategorii + link `target_url`. Adresy odbiorców pobierane batchem z `registrations accepted`.
- Ograniczenie rozpylenia: zbiorczy e-mail (digest) zamiast N maili — jedna wiadomość na publikację z listą odbiorców w BCC, lub pojedyncze wysyłki z limitem zgodnym z `RATE_LIMIT_*` z SPEC-020.

## Zakres

**W zakresie:** backend (handlery, template MailHog, testy z `DiscardingEmailService`), przełącznik env `EMAIL_NOTIFICATIONS_ENABLED` (default false w dev).
**Poza zakresem:** push web/push mobile, preferencje per użytkownik (osobny spec), e-mail o obecności.

## Wpływ

- Backend: rozszerzenie `src/articles/service.py` + `src/competition/service.py`, nowy moduł template'ów e-mail; brak zmian schematu bazy.

## Alternatywy rozważane

- Web Push — odrzucony na ten moment: wymaga service workera i VAPID po stronie frontendu; e-mail jest już w stacku.

## Changelog

- 2026-12-06 — utworzono spec
