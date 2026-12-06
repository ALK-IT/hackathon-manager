import { useEffect, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui'
import { getHackathonStats } from '../api/statsApi'
import type { HackathonStats } from '../types'
import { useTranslation } from '../../../i18n/useTranslation'

interface StatsPanelProps {
  hackathonPublicId: string
}

function formatNumber(value: number, language: 'pl' | 'en'): string {
  return value.toLocaleString(language === 'en' ? 'en-US' : 'pl-PL')
}

function formatDecimal(value: number, language: 'pl' | 'en'): string {
  return value.toLocaleString(language === 'en' ? 'en-US' : 'pl-PL', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
}

function formatDayLabel(value: string, language: 'pl' | 'en'): string {
  return new Date(value).toLocaleDateString(language === 'en' ? 'en-US' : 'pl-PL', {
    day: 'numeric',
    month: 'short',
  })
}

interface KpiCardProps {
  title: string
  rows: Array<[string, string]>
}

function KpiCard({ title, rows }: KpiCardProps) {
  return (
    <Card className="grid gap-3 p-6">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      <dl className="grid gap-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-2">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

export function StatsPanel({ hackathonPublicId }: StatsPanelProps) {
  const { language, t } = useTranslation()
  const [stats, setStats] = useState<HackathonStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function loadStats() {
      try {
        const data = await getHackathonStats(hackathonPublicId, controller.signal)
        if (!controller.signal.aborted) setStats(data)
      } catch {
        if (!controller.signal.aborted) setLoadError(t.statsError)
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadStats()
    return () => controller.abort()
  }, [hackathonPublicId, language, requestVersion, t.statsError])

  const maxDailyCount = stats
    ? Math.max(1, ...stats.registrations.daily.map((entry) => entry.count))
    : 1

  return (
    <section aria-labelledby="stats-panel-heading" className="grid gap-6">
      <h2 id="stats-panel-heading" className="text-xl font-semibold tracking-tight">
        {t.statsTitle}
      </h2>

      {isLoading && <Spinner label={t.statsLoading} />}

      {loadError && (
        <div className="grid gap-2">
          <Alert variant="error">{loadError}</Alert>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setRequestVersion((value) => value + 1)}
          >
            {t.retry}
          </Button>
        </div>
      )}

      {!isLoading && !loadError && stats && (
        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title={t.statsRegistrationsTitle}
              rows={[
                [t.statsTotal, formatNumber(stats.registrations.total, language)],
                [t.statsPending, formatNumber(stats.registrations.pending, language)],
                [t.statsAccepted, formatNumber(stats.registrations.accepted, language)],
                [t.statsRejected, formatNumber(stats.registrations.rejected, language)],
                [t.statsWithdrawn, formatNumber(stats.registrations.withdrawn, language)],
              ]}
            />
            <KpiCard
              title={t.statsAttendanceTitle}
              rows={[
                [
                  t.statsCheckedIn,
                  `${formatNumber(stats.attendance.checked_in, language)} / ${formatNumber(stats.attendance.accepted, language)}`,
                ],
                [
                  `${t.statsAttendanceAccepted} %`,
                  `${formatDecimal(stats.attendance.checked_in_percentage, language)}%`,
                ],
              ]}
            />
            <KpiCard
              title={t.statsTeamsTitle}
              rows={[
                [t.statsTotal, formatNumber(stats.teams.total, language)],
                [t.statsTeamsFull, formatNumber(stats.teams.full, language)],
                [t.statsTeamsFreeSeats, formatNumber(stats.teams.with_free_seats, language)],
                [t.statsAverageTeamSize, formatDecimal(stats.teams.average_size, language)],
              ]}
            />
            <KpiCard
              title={t.statsResourcesTitle}
              rows={[
                [t.statsTotal, formatNumber(stats.resources.items_total, language)],
                [t.statsResourcesAssigned, formatNumber(stats.resources.items_assigned, language)],
                [t.statsResourcesAvailable, formatNumber(stats.resources.items_available, language)],
              ]}
            />
          </div>

          {stats.registrations.daily.length > 0 && (
            <Card className="grid gap-3 p-6">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {t.statsDailyTitle}
              </h3>
              <ul className="grid gap-2">
                {stats.registrations.daily.map((entry) => (
                  <li key={entry.date} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {formatDayLabel(entry.date, language)}
                    </span>
                    <div
                      className="h-4 rounded bg-primary/80"
                      role="img"
                      aria-label={`${formatDayLabel(entry.date, language)}: ${entry.count}`}
                      style={{ width: `${Math.round((entry.count / maxDailyCount) * 100)}%` }}
                    />
                    <span className="text-xs font-medium">{formatNumber(entry.count, language)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <div className="grid gap-6">
            <div className="grid gap-2">
              <h3 className="text-lg font-semibold">{t.statsCategoriesTitle}</h3>
              {stats.competition_categories.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.competitionEmpty}</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t.categoryName}</TableHead>
                      <TableHead className="text-right">{t.statsEntriesCount}</TableHead>
                      <TableHead className="text-right">{t.statsEvaluated}</TableHead>
                      <TableHead className="text-right">{t.statsAverageScore}</TableHead>
                      <TableHead className="text-right">{t.statsVotes}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.competition_categories.map((category) => (
                      <TableRow key={category.public_id}>
                        <TableCell>{category.name}</TableCell>
                        <TableCell className="text-right">
                          {formatNumber(category.entries, language)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatNumber(category.evaluated, language)}
                        </TableCell>
                        <TableCell className="text-right">
                          {category.average_score === null
                            ? '—'
                            : formatDecimal(category.average_score, language)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatNumber(category.votes, language)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>

            <div className="grid gap-2">
              <h3 className="text-lg font-semibold">{t.statsTasksTitle}</h3>
              {stats.tasks.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.noTasks}</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t.taskName}</TableHead>
                      <TableHead className="text-right">{t.statsSubmissions}</TableHead>
                      <TableHead className="text-right">{t.statsEvaluated}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.tasks.map((task) => (
                      <TableRow key={task.public_id}>
                        <TableCell>{task.title}</TableCell>
                        <TableCell className="text-right">
                          {formatNumber(task.submissions, language)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatNumber(task.evaluated, language)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
