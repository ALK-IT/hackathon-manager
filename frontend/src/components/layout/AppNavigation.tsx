import { NavLink } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/i18n/useTheme'
import { useTranslation } from '@/i18n/useTranslation'

const navLinkClassName = ({ isActive }: { isActive: boolean }) =>
  [
    'rounded-sm px-3 py-1.5 text-sm font-semibold uppercase tracking-wide transition-colors',
    isActive ? 'bg-primary text-white' : 'text-white/80 hover:bg-white/10 hover:text-white',
  ].join(' ')

export function AppNavigation() {
  const { t } = useTranslation()
  const { theme, setStoredTheme } = useTheme()

  return (
    <header className="sticky top-0 z-40 border-b-4 border-primary bg-[#030928] shadow-md">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-bold uppercase tracking-wider text-foreground">
            Hackathon
          </span>
          <span className="hidden text-sm font-semibold uppercase tracking-widest text-primary sm:inline">
            Manager
          </span>
        </div>
        <div className="flex items-center gap-2">
          <nav aria-label="Główna nawigacja" className="flex items-center gap-1">
            <NavLink to="/hackathons" className={navLinkClassName}>
              {t.hackathons}
            </NavLink>
          </nav>
          <button
            type="button"
            aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
            title={theme === 'dark' ? t.themeLight : t.themeDark}
            onClick={() => setStoredTheme(theme === 'dark' ? 'light' : 'dark')}
            className="grid size-9 cursor-pointer place-items-center rounded-full border border-border bg-transparent text-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            {theme === 'dark' ? (
              <Sun className="size-4" aria-hidden="true" />
            ) : (
              <Moon className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
