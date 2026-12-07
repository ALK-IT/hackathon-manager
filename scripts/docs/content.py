MANUAL_TITLE = "Hackathon Manager — instrukcja systemu"
MANUAL_SUBTITLE = "Podręcznik użytkownika i organizatora · wersja 1.0 · grudzień 2026"

SECTIONS = [
    {
        "title": "1. Wprowadzenie",
        "blocks": [
            ("p", "Hackathon Manager to platforma do prowadzenia hackathonów: od rejestracji uczestników, przez drużyny, agendę i konkursy, po oceny, statystyki, ankiety i certyfikaty. System obsługuje trzy główne role: uczestnika, organizatora (wraz ze współorganizatorami) oraz jurora zewnętrznego; konto administratora zarządza całej instancji."),
            ("ul", [
                "Uczestnik — rejestruje się na wydarzenie, dołącza do drużyny, zapisuje się na warsztaty, zgłasza rozwiązania, głosuje i wypełnia ankiety.",
                "Organizator — tworzy wydarzenie, prowadzi rejestracje, drużyny, agendę, konkursy, jury, zasoby, statystyki, ankiety i certyfikaty.",
                "Juror — zewnętrzne konto zaproszone przez organizatora, ocenia wyznaczone kategorie konkursowe.",
                "Administrator — zarządza hackathonami i kontami w całej instancji.",
            ]),
            ("p", "Interfejs jest dwujęzyczny (polski i angielski) — przełącznik języka znajduje się w nagłówku aplikacji. Treści tworzone przez organizatora (artykuły, kategorie, agenda) mogą mieć dwie wersje językowe. Dostępny jest też tryb ciemny."),
        ],
    },
    {
        "title": "2. Konta i logowanie",
        "image": "02-login.png",
        "image_caption": "Ekran logowania",
        "blocks": [
            ("p", "Rejestracja konta odbywa się ze strony głównej („Register”). Po podaniu adresu e-mail i hasła system wysyła wiadomość z linkiem weryfikacyjnym — konto trzeba potwierdzić przed pierwszym logowaniem. Podczas rejestracji wymagana jest akceptacja regulaminu."),
            ("ul", [
                "Logowanie: adres e-mail + hasło. W przypadku zapomnienia hasła użyj opcji „Forgot password”.",
                "Uwierzytelnienie oparte jest o tokeny (JWT) z automatycznym odświeżaniem sesji.",
                "Profil i ustawienia konta (imię, język, preferencje powiadomień, certyfikaty) znajdziesz na stronie „Profile → Settings”.",
            ]),
        ],
    },
    {
        "title": "3. Publiczna strona wydarzenia",
        "image": "01-public-agenda.png",
        "image_caption": "Widok publiczny wydarzenia (agenda)",
        "blocks": [
            ("p", "Lista hackathonów i strona szczegółów wydarzenia są publiczne — można je otworzyć bez logowania i podzielić się linkiem z partnerami czy kandydatami. Osoba niezalogowana widzi tryb „Podgląd publiczny”: informacje o wydarzeniu, agendę, opublikowane aktualności i widoczne kategorie konkursowe."),
            ("p", "Przycisk „Zarejestruj się” prowadzi do rejestracji konta i zgłoszenia udziału. Dane prywatne (zgłoszenia drużyn, rankingi, statystyki, listy obecności) nie są dostępne publicznie."),
        ],
    },
    {
        "title": "4. Rejestracja na hackathon i drużyny",
        "image": "07-teams-board.png",
        "image_caption": "Tablica rekrutacyjna drużyn z aplikacją o dołączenie",
        "blocks": [
            ("p", "Zalogowany uczestnik rejestruje się na wydarzenie z jego strony szczegółów (okno rejestracji ustala organizator). Jeśli wydarzenie przewiduje drużyny, uczestnik podczas rejestracji może utworzyć nową drużynę albo dołączyć do istniejącej kodem zaproszenia."),
            ("p", "Status zgłoszenia (oczekujące / zaakceptowane / odrzucone) zmienia organizator; uczestnik dostaje o tym powiadomienie w aplikacji i opcjonalnie e-mail."),
            ("h3", "Tablica rekrutacyjna drużyn"),
            ("p", "Drużyny szukające członków mogą włączyć rekrutację (przełącznik „Rekrutuje”). Wtedy pojawiają się na tablicy w strefie uczestnika: nazwa, zajętość i liczba wolnych miejsc. Uczestnik aplikuje przyciskiem „Aplikuj” (opcjonalnie z wiadomością), może też wycofać podanie, dopóki nie zostało rozpatrzone. Organizator akceptuje lub odrzuca podania — akceptacja od razu dołącza uczestnika do drużyny (z poszanowaniem limitu miejsc)."),
        ],
    },
    {
        "title": "5. Panel uczestnika",
        "blocks": [
            ("p", "Strefa uczestnika („Participant area”) to centrum wydarzenia. Znajdziesz w niej zakładki: przegląd hackathonu, aktualności, konkursy, harmonogram, tablicę drużyn, ankiety oraz przydzielone zasoby (np. dane dostępowe). Wszystkie funkcje opisane w dalszych rozdziałach są dostępne właśnie stąd."),
        ],
    },
    {
        "title": "6. Harmonogram i zapisy na warsztaty",
        "blocks": [
            ("p", "Organizator buduje agendę wydarzenia: wykłady, warsztaty, punkty kontrolne, przerwy — każdy punkt ma godzinę, miejsce i opcjonalny limit miejsc. Agenda jest publiczna, a każdy (także niezalogowany) może pobrać plik kalendarza (ICS) przyciskiem „Dodaj do kalendarza”."),
            ("h3", "Zapisy i kolejka rezerwowa"),
            ("p", "Na punkty z limitem miejsc uczestnicy zapisują się przyciskiem „Zapisz się”. Po zapełnieniu limitu kolejne osoby trafiają na listę rezerwową — widzą swoją pozycję w kolejce. Gdy ktoś się wypisze, pierwsza osoba z kolejki automatycznie awansuje i dostaje powiadomienie. Organizator widzi w panelu zarządzania zarówno listę zapisanych, jak i kolejkę."),
            ("img2", ("05-participant-signed-up.png", "Zapis na warsztat — potwierdzenie", "06-participant-waitlist.png", "Kolejka rezerwowa z pozycją")),
        ],
    },
    {
        "title": "7. Aktualności i ogłoszenia",
        "blocks": [
            ("p", "Organizator publikuje artykuły w zakładce „Aktualności”: mogą być szkicem albo opublikowane, każda z wersją polską i angielską. Publikacja wysyła powiadomienie uczestnikom (zgodnie z ich preferencjami)."),
            ("p", "Ogłoszenia to artykuły oznaczone flagą „Ogłoszenie” — publikują się natychmiast i pojawiają się na czerwonym pasku u góry strony (z możliwością ukrycia). Są przeznaczone na komunikaty operacyjne typu „prezentacje za 5 minut”. Pasek odświeża się automatycznie co minutę."),
        ],
    },
    {
        "title": "8. Konkursy, oceny i głosowanie",
        "blocks": [
            ("p", "Organizator tworzy kategorie konkursowe z kryteriami oceny (np. „Pomysł — 10 pkt”) i terminem zgłoszeń. Drużyny wysyłają zgłoszenia (link do repozytorium GitHub) ze strefy uczestnika — jedna drużyna, jedno zgłoszenie na kategorię."),
            ("h3", "Ocenianie"),
            ("p", "Po upływie terminu zgłoszeń organizator (albo zaproszony juror) ocenia zgłoszenia według kryteriów, wystawia punkty i opinię. Ranking kategorii jest widoczny dla uczestników, gdy organizator udostępni wyniki."),
            ("h3", "Jury zewnętrzne"),
            ("p", "Organizator może zaproszić mailem jurorów zewnętrznych i przypisać im konkretne kategorie. Juror loguje się zwykłym kontem i widzi wyłącznie swoje kategorie: listy zgłoszeń, ocenianie i rankingi."),
            ("h3", "Głosowanie uczestników (Community Choice)"),
            ("p", "Organizator może włączyć głosowanie na kategorię (z opcjonalnym terminem zamknięcia). Każdy zaakceptowany uczestnik ma jeden głos na kategorię, nie może głosować na własną drużynę, może zmienić lub wycofać głos przed terminem. Liczba głosów wchodzi do statystyk kategorii."),
        ],
    },
    {
        "title": "9. Obecność (check-in QR)",
        "blocks": [
            ("p", "Organizator otwiera sesję check-in z kodem QR (wyświetlanym na ekranie wydarzenia). Uczestnicy skanują kod i potwierdzają obecność w aplikacji. Obecności zasilają statystyki frekwencji i są warunkiem wystawienia certyfikatu udziału."),
        ],
    },
    {
        "title": "10. Statystyki organizatora",
        "image": "03-organizer-stats.png",
        "image_caption": "Panel statystyk: KPI, kategorie i wykres rejestracji",
        "blocks": [
            ("p", "Zakładka „Statystyki” na stronie wydarzenia agreguje dane w czasie zbliżonym do rzeczywistego (cache 60 s): zgłoszenia wg statusów z krzywą dzienną, frekwencja (check-in vs zaakceptowani), drużyny (pełne / z wolnymi miejscami / średnia wielkość), kategorie konkursowe (zgłoszenia, oceny, średnie ocen, głosy), zadania (rozwiązania, oceny) oraz zasoby (przypisane / dostępne). Wykres dzienny zbudowany jest w czystym CSS — bez zewnętrznych bibliotek."),
        ],
    },
    {
        "title": "11. Ankiety po wydarzeniu",
        "image": "08-surveys.png",
        "image_caption": "Formularz ankiety w strefie uczestnika",
        "blocks": [
            ("p", "Organizator tworzy ankiety z pytaniami typu skala 1–5 lub tekst (opcjonalnie obowiązkowymi) i otwiera je np. po zakończeniu wydarzenia. Uczestnik widzi ankiety w zakładce „Ankiety”, wypełnia je raz, a status „Wypełniona” potwierdza wysyłkę."),
            ("p", "Wyniki (średnie, rozkład ocen, odpowiedzi tekstowe) są dostępne dla organizatora w widoku ankiety — przydatne do retrospektywy i raportów."),
        ],
    },
    {
        "title": "12. Certyfikaty udziału",
        "image": "09-certificate-verification.png",
        "image_caption": "Weryfikacja nieistniejącego certyfikatu — komunikat kontrolny",
        "blocks": [
            ("p", "Organizator generuje certyfikaty PDF jednym klikkiem — system wystawia je wszystkim uczestnikom ze statusem „zaakceptowany” i odnotowaną obecnością. Certyfikaty są idempotentne (ponowne generowanie pomija już wystawione)."),
            ("img2", ("04-organizer-certificates.png", "Panel certyfikatów organizatora", "10-certificate-valid.png", "Publiczna strona weryfikacji")),
            ("p", "Uczestnik pobiera swój certyfikat ze strony profilu („Certyfikaty → Pobierz PDF”). Każdy certyfikat ma publiczny adres weryfikacyjny — pracodawca lub uczelnia może sprawdzić autentyczność bez konta: strona pokazuje odbiorcę, wydarzenie, datę wystawienia i status „Ważny”."),
        ],
    },
    {
        "title": "13. Powiadomienia i preferencje",
        "blocks": [
            ("p", "System wysyła powiadomienia w aplikacji (dzwonek w nagłówku) oraz e-maile. Uczestnik decyduje o każdym typie osobno — na stronie profilu w sekcji „Powiadomienia” przełącznikami włącza/wyłącza kanał (aplikacja / e-mail) dla zdarzeń: zmiana statusu zgłoszenia, nowy artykuł, nowa kategoria konkursowa, zmiana drużyny, nowy punkt agendy, awans z kolejki rezerwowej."),
        ],
    },
    {
        "title": "14. Organizacja wydarzenia krok po kroku",
        "blocks": [
            ("ol", [
                "Utwórz hackathon (nazwa, opis, daty, okno rejestracji, limit uczestników, maks. drużyna) — dostępne dla administratora.",
                "Dodaj współorganizatorów w zakładce „Współorganizatorzy”.",
                "Skonfiguruj pytania rejestracyjne (zakładka „Pytania”) i otwórz rejestrację.",
                "Rozpatruj zgłoszenia w zakładce „Uczestnicy” (akceptuj / odrzucaj).",
                "Prowadź drużyny w zakładce „Drużyny”: twórz, przenoś uczestników, rozpatruj podania z tablicy rekrutacyjnej.",
                "Zbuduj agendę („Agenda”): punkty programu, limity miejsc, zapisy; udostępnij ICS.",
                "Opublikuj aktualności i ogłoszenia; twórz kategorie konkursowe z kryteriami.",
                "W dniu wydarzenia: sesje check-in QR, przydziel zasoby (dane dostępowe) drużynom.",
                "Po terminie zgłoszeń: oceniaj (sam lub z jurorami), włącz głosowanie community, udostępnij wyniki.",
                "Po wydarzeniu: ankiety, statystyki, certyfikaty.",
            ]),
            ("p", "Współorganizatorzy mają te same prawa co organizator wydarzenia (poza usuwaniem wydarzenia)."),
        ],
    },
    {
        "title": "15. Język, treści dwujęzyczne i wygląd",
        "blocks": [
            ("p", "Przycisk „Change language” przełącza interfejs między polskim a angielskim; wybór zapamiętywany jest w profilu użytkownika. Organizator może dla artykułów, kategorii i punktów agendy podać obie wersje (zakładki PL/EN w formularzu); uczestnik widzi treść w swoim języku, z awaryjnym powom do drugiej wersji. Panel organizatora oznacza treści bez tłumaczenia plakietką „brak tłumaczenia EN”. Tryb ciemny włącza się przełącznikiem w nagłówku i zapamiętuje wybór."),
        ],
    },
    {
        "title": "16. Testy i uruchamianie",
        "blocks": [
            ("p", "Testy E2E (Playwright) przechodzą pełne ścieżki: publiczny podgląd, logowanie, statystyki i certyfikaty organizatora, zapis i kolejka rezerwowa, tablica drużyn, ankieta i weryfikacja certyfikatu. Suite seeduje własne dane przez API (hackathon, agenda, artykuł, kategoria, ankieta, rejestracje) i robi screenshoty do dokumentacji."),
            ("code", "# uruchomienie pełnego stacku\nENV=local docker compose up -d --build\n\n# seed danych demo (admin@local.dev / Admin123!)\ndocker compose exec backend python -m scripts.seed\n\n# testy E2E z CI (Playwright + Chromium)\ncd frontend && npx playwright test"),
            ("p", "Testy jednostkowe: backend — pytest w kontenerze (658 testów), frontend — vitest + React Testing Library (298 testów). Walidacja stylu: ruff + black (backend), eslint + tsc (frontend)."),
        ],
    },
    {
        "title": "17. Architektura w skrócie",
        "blocks": [
            ("ul", [
                "Backend: FastAPI + SQLAlchemy (async) + PostgreSQL + Redis (cache, rate limity) + Alembic (migracje 0001–0041).",
                "Frontend: React 19 + TypeScript + Tailwind v4 + shadcn/ui; i18n PL/EN w jednym module.",
                "Powiadomienia: in-app w transakcji, e-maile przez SMTP (dev: MailHog), gating per preferencje użytkownika.",
                "Certyfikaty: generator PDF (reportlab) po stronie serwera; publiczna weryfikacja po UUID.",
                "Testy: pytest / vitest / Playwright E2E + CodeQL + audyty zależności w CI.",
            ]),
        ],
    },
]
