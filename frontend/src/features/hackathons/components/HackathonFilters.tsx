import type { HackathonFilters as Filters } from '../types'
import type { Language } from '../../auth'
import { getTranslations } from '../../../i18n/useTranslation'
import { Label, Select } from '../../../components/ui'

interface HackathonFiltersProps {
  filters: Filters
  language?: Language
  onChange: (filters: Filters) => void
}

function toFilterValue(value: string): boolean | undefined {
  if (value === 'true') return true
  if (value === 'false') return false
  return undefined
}

export function HackathonFilters({ filters, language = 'pl', onChange }: HackathonFiltersProps) {
  const t = getTranslations(language)
  return (
    <aside className="hidden w-44 shrink-0 md:block" aria-labelledby="hackathon-filters-heading">
      <h2 id="hackathon-filters-heading" className="text-sm font-semibold text-muted-foreground">{t.filters}</h2>
      <div className="mt-4 grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor="upcoming-filter">{t.date}</Label>
          <Select
            id="upcoming-filter"
            value={filters.upcoming === undefined ? '' : String(filters.upcoming)}
            onChange={(event) =>
              onChange({ ...filters, upcoming: toFilterValue(event.target.value) })
            }
          >
            <option value="">{t.all}</option>
            <option value="true">{t.upcoming}</option>
            <option value="false">{t.started}</option>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="registration-filter">{t.registration}</Label>
          <Select
            id="registration-filter"
            value={
              filters.registrationOpen === undefined ? '' : String(filters.registrationOpen)
            }
            onChange={(event) =>
              onChange({
                ...filters,
                registrationOpen: toFilterValue(event.target.value),
              })
            }
          >
            <option value="">{t.all}</option>
            <option value="true">{t.open}</option>
            <option value="false">{t.closed}</option>
          </Select>
        </div>
      </div>
    </aside>
  )
}
