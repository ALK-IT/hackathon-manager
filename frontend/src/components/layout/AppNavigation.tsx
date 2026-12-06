import { NavLink } from 'react-router-dom'

const navLinkClassName = ({ isActive }: { isActive: boolean }) =>
  [
    'rounded-sm px-3 py-1.5 text-sm font-semibold uppercase tracking-wide transition-colors',
    isActive
      ? 'bg-primary text-white'
      : 'text-white/80 hover:bg-white/10 hover:text-white',
  ].join(' ')

export function AppNavigation() {
  return (
    <header className="sticky top-0 z-40 border-b-4 border-primary bg-[#030928] shadow-md">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-bold uppercase tracking-wider text-white">
            Hackathon
          </span>
          <span className="hidden text-sm font-semibold uppercase tracking-widest text-primary sm:inline">
            Manager
          </span>
        </div>
        <nav aria-label="Główna nawigacja" className="flex items-center gap-1">
          <NavLink to="/hackathons" className={navLinkClassName}>
            Hackathony
          </NavLink>
        </nav>
      </div>
    </header>
  )
}
