# Specyfikacje — hackathon-manager

Ten projekt stosuje metodologię **spec-driven development**: przed implementacją nietrywialnej funkcjonalności lub istotnej zmiany architektonicznej powstaje krótka specyfikacja w tym katalogu.

Wzorowane na podejściu z [open-mercato](https://github.com/open-mercato/open-mercato) (`.ai/specs/`).

## Proces

1. Nowa funkcjonalność / istotna zmiana → `/new-spec` (skill Claude Code) przeprowadzi analizę wymagań i utworzy plik `SPEC-XXX-2026-07-24-krotki-tytul.md` na bazie [TEMPLATE.md](TEMPLATE.md). Można też zrobić to ręcznie.
2. Spec opisuje: problem, proponowane rozwiązanie, wpływ na frontend/backend, alternatywy.
3. Gdy spec ma status `Zaakceptowany` → `/spec-to-issues` rozbija go na konkretne issues na GitHubie i dodaje je do kanbanu.
4. Status specu: `Proponowany` → `Zaakceptowany` → `Zaimplementowany` (aktualizuj nagłówek pliku). Po zaimplementowaniu spec przenosi się do [implemented/](implemented/).
5. Pull request odnosi się do specu w opisie (patrz szablon PR) — agent AI (`ai-review`) ostrzeże, jeśli nietrywialny PR nie ma odniesienia do żadnego SPEC-a.
6. `/spec-status` — okresowy audyt: sprawdza, czy statusy speców zgadzają się z rzeczywistymi PR-ami/issues na GitHubie.

## Indeks specyfikacji

| #        | Tytuł | Status | Plik |
|----------|---|---|---|
| SPEC-001 | Hello World — szkielet frontend/backend | Zaimplementowany | [SPEC-001-hello-world.md](SPEC-001-hello-world.md) |
| SPEC-002 | Postgres + Redis + ORM — przykładowy szkielet architektury | Zaimplementowany | [implemented/SPEC-002-2026-07-24-postgres-redis-przyklad.md](implemented/SPEC-002-2026-07-24-postgres-redis-przyklad.md) |
| SPEC-003 | Rejestracja, logowanie i sesje JWT | Zaimplementowany | [implemented/SPEC-003-2026-08-03-logowanie-jwt.md](implemented/SPEC-003-2026-08-03-logowanie-jwt.md) |
| SPEC-004 | CRUD hackathonów i kontekstowe uprawnienia organizatorów | Zaimplementowany | [implemented/SPEC-004-2026-08-03-crud-hackathonow.md](implemented/SPEC-004-2026-08-03-crud-hackathonow.md) |
| SPEC-005 | Drużyny tworzone podczas zgłoszenia na hackathon | Zaimplementowany | [implemented/SPEC-005-2026-08-09-druzyny-w-zgloszeniach.md](implemented/SPEC-005-2026-08-09-druzyny-w-zgloszeniach.md) |
| SPEC-006 | Zgłoszenia uczestników na hackathony | Zaimplementowany | [implemented/SPEC-006-2026-08-12-zgloszenia-na-hackathony.md](implemented/SPEC-006-2026-08-12-zgloszenia-na-hackathony.md) |
| SPEC-007 | Audyt ostatniej zmiany statusu zgłoszenia | Zaimplementowany | [implemented/SPEC-007-2026-08-15-audyt-zmiany-statusu-zgloszenia.md](implemented/SPEC-007-2026-08-15-audyt-zmiany-statusu-zgloszenia.md) |
| SPEC-008 | Strategia testów backendu i przepływy E2E | Zaimplementowany | [implemented/SPEC-008-2026-08-16-strategia-testow-backendu-e2e.md](implemented/SPEC-008-2026-08-16-strategia-testow-backendu-e2e.md) |
| SPEC-009 | Frontend uwierzytelniania i routing | Zaimplementowany | [implemented/SPEC-009-2026-08-11-frontend-auth-routing.md](implemented/SPEC-009-2026-08-11-frontend-auth-routing.md) |
| SPEC-010 | Zasoby hackathonu i ręczny przydział | Zaimplementowany | [implemented/SPEC-010-2026-08-20-zasoby-hackathonu.md](implemented/SPEC-010-2026-08-20-zasoby-hackathonu.md) |
| SPEC-011 | Frontend pytań rejestracyjnych i ustawień hackathonu | Zaimplementowany | [implemented/SPEC-011-2026-08-22-frontend-pytan-i-ustawien-hackathonu.md](implemented/SPEC-011-2026-08-22-frontend-pytan-i-ustawien-hackathonu.md) |
| SPEC-012 | Frontend zarządzania zgłoszeniami | Zaimplementowany | [implemented/SPEC-012-2026-08-23-frontend-zarzadzania-zgloszeniami.md](implemented/SPEC-012-2026-08-23-frontend-zarzadzania-zgloszeniami.md) |
| SPEC-013 | Spójny kontrakt błędów API | Zaimplementowany | [implemented/SPEC-013-2026-08-24-spojny-kontrakt-bledow-api.md](implemented/SPEC-013-2026-08-24-spojny-kontrakt-bledow-api.md) |
| SPEC-014 | Potwierdzanie konta i reset hasła przez e-mail | Zaimplementowany | [implemented/SPEC-014-2026-09-02-email-verification-password-reset.md](implemented/SPEC-014-2026-09-02-email-verification-password-reset.md) |
| SPEC-015 | Profil użytkownika i lista własnych hackathonów | Zaimplementowany | [implemented/SPEC-015-2026-09-04-profil-uzytkownika.md](implemented/SPEC-015-2026-09-04-profil-uzytkownika.md) |
| SPEC-016 | Strefa uczestnika i status zgłoszenia na liście hackathonów | Zaimplementowany | [implemented/SPEC-016-2026-08-26-strefa-uczestnika.md](implemented/SPEC-016-2026-08-26-strefa-uczestnika.md) |
| SPEC-017 | Zadania hackathonu i rozwiązania drużyn | Zaimplementowany | [SPEC-017-2026-09-03-zadania-i-rozwiazania-druzyn.md](implemented/SPEC-017-2026-09-03-zadania-i-rozwiazania-druzyn.md) |
| SPEC-018 | Odliczanie na publicznej stronie hackathonu | Zaimplementowany | [implemented/SPEC-018-2026-08-26-odliczanie-hackathonu.md](implemented/SPEC-018-2026-08-26-odliczanie-hackathonu.md) |
| SPEC-019 | Potwierdzanie obecności uczestników kodem QR | Zaimplementowany | [implemented/SPEC-019-2026-09-07-potwierdzanie-obecnosci-qr.md](implemented/SPEC-019-2026-09-07-potwierdzanie-obecnosci-qr.md) |
| SPEC-020 | Rate limiting endpointów auth | Zaimplementowany | [implemented/SPEC-020-2026-09-10-rate-limiting-endpointow-auth.md](implemented/SPEC-020-2026-09-10-rate-limiting-endpointow-auth.md) |
| SPEC-021 | Powiadomienia w aplikacji | Zaimplementowany | [implemented/SPEC-021-2026-09-11-powiadomienia-w-aplikacji.md](implemented/SPEC-021-2026-09-11-powiadomienia-w-aplikacji.md) |
| SPEC-022 | Rotacja kluczy szyfrowania zasobów | Zaimplementowany | [implemented/SPEC-022-2026-09-13-rotacja-kluczy-zasobow.md](implemented/SPEC-022-2026-09-13-rotacja-kluczy-zasobow.md) |
| SPEC-023 | Ocena rozwiązań drużyn | Zaimplementowany | [SPEC-023-2026-09-14-ocena-rozwiazan-druzyn.md](SPEC-023-2026-09-14-ocena-rozwiazan-druzyn.md) |
| SPEC-024 | Frontendowy panel „Moje zasoby” | Zaimplementowany | [implemented/SPEC-024-2026-08-27-panel-moje-zasoby.md](implemented/SPEC-024-2026-08-27-panel-moje-zasoby.md) |
| SPEC-025 | Odbiór i odsłanianie przypisanych zasobów | Zaimplementowany | [implemented/SPEC-025-2026-09-03-odbior-przypisanych-zasobow.md](implemented/SPEC-025-2026-09-03-odbior-przypisanych-zasobow.md) |
| SPEC-026 | Ustawienia użytkownika | Zaimplementowany | [implemented/SPEC-026-2026-09-12-ustawienia-uzytkownika.md](implemented/SPEC-026-2026-09-12-ustawienia-uzytkownika.md) |
| SPEC-027 | Podsumowanie uczestnictwa w hackathonie | Zaimplementowany | [implemented/SPEC-027-2026-09-21-podsumowanie-hackathonu.md](implemented/SPEC-027-2026-09-21-podsumowanie-hackathonu.md) |
| SPEC-028 | Egzekwowanie limitu uczestników hackathonu | Zaimplementowany | [implemented/SPEC-028-2026-09-22-limit-uczestnikow-hackathonu.md](implemented/SPEC-028-2026-09-22-limit-uczestnikow-hackathonu.md) |
| SPEC-029 | Paginacja obecności i drużyn | Zaimplementowany | [implemented/SPEC-029-2026-09-14-paginacja-obecnosci-i-druzyn.md](implemented/SPEC-029-2026-09-14-paginacja-obecnosci-i-druzyn.md) |
| SPEC-030 | Wpisy (artykuły) wydarzenia z powiadomieniami uczestników | Zaimplementowany | [implemented/SPEC-030-2026-12-05-wpisy-wydarzenia-z-powiadomieniami.md](implemented/SPEC-030-2026-12-05-wpisy-wydarzenia-z-powiadomieniami.md) |
| SPEC-031 | Samodzielna zmiana drużyny | Zaimplementowany | [implemented/SPEC-031-2026-09-30-zmiana-druzyny.md](implemented/SPEC-031-2026-09-30-zmiana-druzyny.md) |
| SPEC-032 | Kategorie konkursowe hackathonu z terminami zgłoszeń | Zaimplementowany | [implemented/SPEC-032-2026-12-05-kategorie-konkursowe-z-terminami.md](implemented/SPEC-032-2026-12-05-kategorie-konkursowe-z-terminami.md) |
| SPEC-033 | Ocena zgłoszeń konkursowych wg kryteriów kategorii | Zaimplementowany | [SPEC-033-2026-12-06-ocena-zgloszen-konkursowych.md](implemented/SPEC-033-2026-12-06-ocena-zgloszen-konkursowych.md) |
| SPEC-034 | Kanał e-mail dla powiadomień o wpisach i konkursach | Zaimplementowany | [SPEC-034-2026-12-06-email-dla-wpisow-i-konkursow.md](implemented/SPEC-034-2026-12-06-email-dla-wpisow-i-konkursow.md) |
| SPEC-035 | Zarządzanie drużynami przez organizatora | Zaimplementowany | [SPEC-035-2026-12-06-zarzadzanie-druzynami-organizatora.md](implemented/SPEC-035-2026-12-06-zarzadzanie-druzynami-organizatora.md) |
| SPEC-036 | Tryb ciemny (dark mode) | Zaimplementowany | [SPEC-036-2026-12-06-tryb-ciemny.md](implemented/SPEC-036-2026-12-06-tryb-ciemny.md) |
| SPEC-037 | Harmonogram (agenda) wydarzenia | Zaimplementowany | [SPEC-037-2026-12-06-harmonogram-wydarzenia.md](implemented/SPEC-037-2026-12-06-harmonogram-wydarzenia.md) |

| SPEC-038 | Konta jurorów zewnętrznych z delegowanym ocenianiem | Zaimplementowany | [SPEC-038-2026-12-06-jurorzy-zewnetrzni.md](implemented/SPEC-038-2026-12-06-jurorzy-zewnetrzni.md) |
| SPEC-039 | Głosowanie uczestników (Community Choice) na zgłoszenia konkursowe | Zaimplementowany | [SPEC-039-2026-12-06-glosowanie-community-choice.md](implemented/SPEC-039-2026-12-06-glosowanie-community-choice.md) |
| SPEC-040 | Preferencje powiadomień użytkownika | Zaimplementowany | [SPEC-040-2026-12-06-preferencje-powiadomien.md](implemented/SPEC-040-2026-12-06-preferencje-powiadomien.md) |
| SPEC-041 | Eksport harmonogramu do kalendarza (ICS) i zapisy na warsztaty | Zaimplementowany | [SPEC-041-2026-12-06-ics-i-zapisy-na-warsztaty.md](implemented/SPEC-041-2026-12-06-ics-i-zapisy-na-warsztaty.md) |
| SPEC-042 | Panel statystyk organizatora | Zaimplementowany | [SPEC-042-2026-12-06-panel-statystyk.md](implemented/SPEC-042-2026-12-06-panel-statystyk.md) |
| SPEC-043 | Wielojęzyczna treść dynamiczna (artykuły, kategorie, harmonogram) | Zaimplementowany | [SPEC-043-2026-12-06-wielojezyczna-tresc.md](implemented/SPEC-043-2026-12-06-wielojezyczna-tresc.md) |

| SPEC-044 | Ogłoszenia na żywo (announcements) | Zaimplementowany | [SPEC-044-2026-12-06-ogloszenia-na-zywo.md](implemented/SPEC-044-2026-12-06-ogloszenia-na-zywo.md) |
| SPEC-045 | Tablica rekrutacyjna drużyn | Zaimplementowany | [SPEC-045-2026-12-06-tablica-rekrutacyjna-druzyn.md](implemented/SPEC-045-2026-12-06-tablica-rekrutacyjna-druzyn.md) |
| SPEC-046 | Certyfikaty udziału (PDF) | Zaimplementowany | [SPEC-046-2026-12-06-certyfikaty-udzialu.md](implemented/SPEC-046-2026-12-06-certyfikaty-udzialu.md) |
| SPEC-047 | Kolejka rezerwowa na warsztaty (waitlist) | Zaimplementowany | [SPEC-047-2026-12-06-kolejka-rezerwowa-warsztaty.md](implemented/SPEC-047-2026-12-06-kolejka-rezerwowa-warsztaty.md) |
| SPEC-048 | Ankiety po wydarzeniu (feedback) | Zaimplementowany | [SPEC-048-2026-12-06-ankietowania-po-wydarzeniu.md](implemented/SPEC-048-2026-12-06-ankietowania-po-wydarzeniu.md) |
| SPEC-049 | Publiczna strona wydarzenia (rozbudowa widoku szczegółów) | Zaimplementowany | [SPEC-049-2026-12-06-publiczna-strona-wydarzenia.md](implemented/SPEC-049-2026-12-06-publiczna-strona-wydarzenia.md) |

Zasady utrzymania tego indeksu i współpracy z agentami AI: [AGENTS.md](AGENTS.md).
