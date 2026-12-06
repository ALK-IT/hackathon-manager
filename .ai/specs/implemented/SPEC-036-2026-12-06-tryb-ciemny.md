# SPEC-036: Tryb ciemny (dark mode)

**Status:** Zaimplementowany
**Data:** 2026-12-06
**Autor:** opencode (na zlecenie zespołu)

## Kontekst / Problem

Po migracji na shadcn/ui (PR #232) motyw jest zbudowany pod dark mode: `index.css` ma pełny zestaw zmiennych w selektorze `.dark` oraz `@custom-variant dark`, ale **nie ma żadnego mechanizmu przełączania** — aplikacja działa wyłącznie w wariancie jasnym. Podczas hackathonów (wieczorne sesje, projektory) ciemny motyw to standard oczekiwany przez użytkowników.

## Proponowane rozwiązanie

- Przełącznik w `AppNavigation` (ikonka Sun/Moon z lucide-react), sterowanie klasą `.dark` na `document.documentElement`.
- Persistencja: `localStorage` (`hackathon-manager-theme`), wartość początkowa z `prefers-color-scheme`, wzorzec reaktywności identyczny jak w `src/i18n/useTranslation.ts` (`useSyncExternalStore` + event `storage`).
- Domyślnie: system; wybór użytkownika nadpisuje.
- Audyt kolorów: weryfikacja kontrastów (WCAG AA) dla wariantu `.dark` — zwłaszcza `--color-primary` (złoto ALK `#B4865E` na ciemnym tle wymaga jaśniejszego wariantu — zapowiedziane w `.dark` jako `--primary: #b4865e` — do walidacji kontrastu z biały tekstem), `bg-accent`, badge'ów statusów i tabeli leaderboard.
- Storybook: dodanie `darkMode` toolbara/podglądu dla obu wariantów.

## Zakres

**W zakresie:** hook `useTheme`, przełącznik, korekta zmiennych `.dark` wg audytu kontrastu, testy (RTL: persistencja, przełączanie, brak flash przy załadaniu — inline skrypt w `index.html`).
**Poza zakresem:** ciemne warianty QR/kodów (kontrast skanowania), motywy custom poza dark.

## Wpływ

- Frontend: `src/i18n/`-like moduł theme, `AppNavigation`, `index.html` (anti-flash inline script), korekty `index.css`.
- Backend: brak zmian.

## Alternatywy rozważane

- `next-themes`-style biblioteka — odrzucona: app jest SPA (Vite), hook to ~30 linii bez zależności.

## Changelog

- 2026-12-06 — utworzono spec
