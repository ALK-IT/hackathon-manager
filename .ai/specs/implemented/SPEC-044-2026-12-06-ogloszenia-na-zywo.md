# SPEC-044: Ogłoszenia na żywo (announcements)

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Organizator potrzebuje kanału „pilne tu i teraz" („prezentacje za 5 min", „awaria wifi na 2. piętrze"). Artykuły (SPEC-030) to treść trwała — za ciężkie na komunikaty operacyjne, a uczestnicy nie odświeżają listy artykułów w trakcie wydarzenia.

## Proponowane rozwiązanie

- Rozszerzenie `Article` o `is_announcement: bool` (migracja) — ogłoszenie = artykuł z flagą, pinned na górze listy.
- Endpointy jak artykuły; ogłoszenia tylko od managera, `is_published` zawsze true przy publish.
- FE: globalny banner (najnowsze pinned announcement) na górze aplikacji dla zalogowanych + polling co 60 s; sekcja ogłoszeń w strefie uczestnika.
- Powiadomienie in-app `article_published` już istnieje (SPEC-040 gating) — brak nowego kind.

## Zakres

**W zakresie:** migracja flagi, serwis/endpointy, banner + polling, testy.
**Poza zakresem:** push notifications (przeglądarkowe), WebSocket/SSE (polling wystarczy), expiry ogłoszeń.

## Wpływ

- Backend: migracja 0036 (kolumna `is_announcement` + index częściowy), articles service/router.
- Frontend: komponent `AnnouncementBanner` w layoutcie, sekcja w panelu uczestnika.

## Alternatywy rozważane

- Osobny moduł `announcements` — odrzucone: duplikacja artykułów (audyt, notyfikacje, i18n 043 dostaje się za darmo).
- WebSocket push — odrzucone: infrastruktura + retry logic za duża na ten use case; polling 60 s wystarczy.

## Changelog

- 2026-12-06 — utworzono spec
