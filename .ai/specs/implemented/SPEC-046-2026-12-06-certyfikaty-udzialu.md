# SPEC-046: Certyfikaty udziału (PDF)

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Uczestnicy (zwłaszcza studenci) potrzebują potwierdzenia udziału w hackathonie — na studia, do CV, do pracodawcy. Obecnie organizator wystawia zaświadczenia ręcznie, per osoba, mailem.

## Proponowane rozwiązanie

- Organizator (manager) z zakładki w HackathonDetailsPage generuje certyfikaty zbiorczo dla uczestników: status registration=accepted + check-in obecny.
- Generator PDF server-side: `reportlab` (czysta Python, bez headless browser); szablon: nagłówek wydarzenia (nazwa, daty), imię i nazwisko, data wystawienia, UUID weryfikacyjny; A4 landscape.
- Endpointy: `POST /hackathons/{id}/certificates/generate` (manager, idempotentyczne per user — flaga `certificate_uuid` na Registration lub encja `Certificate`), `GET /hackathons/{id}/certificates/{uuid}/pdf` (publiczny po UUID — link do weryfikacji), `GET /me/certificates` (lista swoich) + `GET .../{uuid}/pdf` (właściciel).
- Uczestnik pobiera certyfikat z profilu; link publiczny `/certificates/{uuid}` w FE pokazuje metadane (komu, za co) — weryfikacja przez pracodawcę bez konta.

## Zakres

**W zakresie:** encja + migracja, generator PDF, endpointy, zakładka managera (lista + generuj), sekcja w profilu uczestnika, testy (w tym generacja PDF na bajtach).
**Poza zakresem:** wysyłka mailem, QR na PDF, spersonalizowane szablony per hackathon (jeden layout), certyfikaty jurorów/organizatorów.

## Wpływ

- Backend: migracja 0038 (`certificates`), nowy moduł `certificates`, zależność `reportlab`.
- Frontend: `features/certificates/` (manager + participant + strona weryfikacji publicznej).

## Alternatywy rozważane

- HTML→PDF przez weasyprint — odrzucone: ciężkie zależności systemowe (cairo/pango) w obrazie docker.
- Generacja po stronie FE (jsPDF) — odrzucone: brak podpisu serwera, łatwa falsyfikacja.

## Changelog

- 2026-12-06 — utworzono spec
