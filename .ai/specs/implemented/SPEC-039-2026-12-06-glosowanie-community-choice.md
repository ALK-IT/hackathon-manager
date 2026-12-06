# SPEC-039: Głosowanie uczestników (Community Choice) na zgłoszenia konkursowe

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Kategorie konkursowe (SPEC-032) mają oceny merytoryczne (SPEC-033), ale nie ma nagrody od uczestników — „Community Choice" to standard hackathonowy, buduje zaangażowanie i nie wymaga jurorów. Obecnie nie istnieje mechanizm głosowania na zgłoszenia innych drużyn.

## Proponowane rozwiązanie

- Opcja per kategoria: `voting_enabled: bool` (domyślnie false) + `voting_deadline` (<= submission_deadline lub po nim — głosowanie na istniejące zgłoszenia po zamknięciu naboru).
- Encja `CompetitionVote`: `category_id`, `entry_id`, `user_id` — **unique(user_id, category_id)**: jeden głos uczestnika na kategorię; FK CASCADE.
- Kto może głosować: uczestnik ze statusem `accepted`, **nie może głosować na własną drużynę** (409 `CANNOT_VOTE_FOR_OWN_TEAM`); głosowanie między `voting_opens` (= submission_deadline) a `voting_deadline`; głos można zmienić/anulować do deadline'u.
- Wyniki: `votes_count` w rankingu kategorii (dla managera zawsze; dla uczestników gdy `results_visible`); osobna kolumna/medal „Community Choice" dla wpisu z max głosami.
- Powiadomienie in-app po zakończeniu głosowania do zwycięskiej drużyny (opcjonalnie).
- Frontend: karta zgłoszenia w widoku uczestnika z przyciskiem „Zagłosuj"/„Cofnij głos" (serce/ikona), licznik głosów widoczny dopiero po publikacji wyników (unikamy bandwagon effectu).

## Zakres

**W zakresie:** backend (encja + migracja, endpointy vote/unvote/results, walidacje, testy), frontend, i18n.
**Poza zakresem:** głosowanie ważone, weryfikacja „jeden urządzenie = jeden głos" (poza kontem), publiczne głosowanie niezalogowanych.

## Wpływ

- Backend: migracja `competition_votes` + kolumny na `competition_categories`, rozszerzenie serwisu i rankingu.
- Frontend: `CompetitionParticipantPanel` (głosowanie), `CompetitionManagerPanel` (włączenie głosowania, wyniki).

## Alternatywy rozważane

- Reakcje/lajki na artykułach — odrzucone: engażują, ale nie są nagrodą; głosowanie per kategoria ma semantykę konkursową.

## Changelog

- 2026-12-06 — utworzono spec
