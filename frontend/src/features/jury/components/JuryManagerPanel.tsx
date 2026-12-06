import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Input, Label, Select, Spinner } from '../../../components/ui'
import { listCategories } from '../../competition/api/competitionApi'
import type { CompetitionCategory } from '../../competition/types'
import { useTranslation } from '../../../i18n/useTranslation'
import { ApiError } from '../../../lib/api/client'
import {
  assignCategory,
  createJuror,
  deleteJuror,
  listJurors,
  unassignCategory,
} from '../api/juryApi'
import type { Juror } from '../types'
import { getJuryErrorMessage } from '../utils/juryMessages'

interface JuryManagerPanelProps {
  hackathonPublicId: string
}

export function JuryManagerPanel({ hackathonPublicId }: JuryManagerPanelProps) {
  const { language, t } = useTranslation()
  const [jurors, setJurors] = useState<Juror[]>([])
  const [categories, setCategories] = useState<CompetitionCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [actionError, setActionError] = useState<string | null>(null)
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [newJurorEmail, setNewJurorEmail] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const [jurorToRemove, setJurorToRemove] = useState<Juror | null>(null)
  const [isRemoving, setIsRemoving] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function load() {
      try {
        const [jurorList, categoryList] = await Promise.all([
          listJurors(hackathonPublicId, controller.signal),
          listCategories(hackathonPublicId, controller.signal),
        ])
        if (!controller.signal.aborted) {
          setJurors(jurorList.items)
          setCategories(categoryList)
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (!controller.signal.aborted) setLoadError(getJuryErrorMessage(error, language))
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [hackathonPublicId, language, requestVersion])

  function refresh() {
    setRequestVersion((value) => value + 1)
  }

  async function handleAddJuror() {
    const email = newJurorEmail.trim()
    if (!email) return

    setIsAdding(true)
    setActionError(null)
    try {
      await createJuror(hackathonPublicId, { email })
      setIsAddOpen(false)
      setNewJurorEmail('')
      refresh()
    } catch (error) {
      setActionError(getJuryErrorMessage(error, language))
    } finally {
      setIsAdding(false)
    }
  }

  async function handleRemoveJuror() {
    if (!jurorToRemove) return

    setIsRemoving(true)
    setActionError(null)
    try {
      await deleteJuror(hackathonPublicId, jurorToRemove.public_id)
      setJurorToRemove(null)
      refresh()
    } catch (error) {
      setActionError(getJuryErrorMessage(error, language))
    } finally {
      setIsRemoving(false)
    }
  }

  async function handleAssign(juror: Juror, categoryPublicId: string) {
    if (!categoryPublicId) return

    setActionError(null)
    try {
      await assignCategory(hackathonPublicId, juror.public_id, {
        category_public_id: categoryPublicId,
      })
      refresh()
    } catch (error) {
      setActionError(getJuryErrorMessage(error, language))
    }
  }

  async function handleUnassign(juror: Juror, categoryPublicId: string) {
    setActionError(null)
    try {
      await unassignCategory(hackathonPublicId, juror.public_id, categoryPublicId)
      refresh()
    } catch (error) {
      if (error instanceof ApiError && error.status === 404 && !loadError) {
        refresh()
        return
      }
      setActionError(getJuryErrorMessage(error, language))
    }
  }

  return (
    <section aria-labelledby="jury-manager-heading" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="jury-manager-heading" className="text-lg font-semibold tracking-tight">
          {t.juryTitle}
        </h2>
        <Button type="button" variant="ghost" onClick={() => setIsAddOpen(true)}>
          {t.addJuror}
        </Button>
      </div>

      {isLoading && <Spinner label={t.juryLoading} />}
      {loadError && <Alert variant="error">{loadError}</Alert>}
      {actionError && <Alert variant="error">{actionError}</Alert>}

      {!isLoading && !loadError && jurors.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.juryEmpty}</p>
      )}

      {!isLoading && !loadError && jurors.length > 0 && (
        <ul className="grid gap-3">
          {jurors.map((juror) => {
            const assignedIds = new Set(juror.categories.map((category) => category.public_id))
            const availableCategories = categories.filter(
              (category) => !assignedIds.has(category.public_id),
            )

            return (
              <li
                key={juror.public_id}
                className="grid gap-2 rounded-lg border border-border p-4"
                data-testid={`juror-${juror.user.email}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="grid gap-0.5">
                    <span className="text-sm font-semibold">{juror.user.name}</span>
                    <span className="text-sm text-muted-foreground">{juror.user.email}</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setJurorToRemove(juror)}
                  >
                    {t.removeJuror}
                  </Button>
                </div>
                {juror.categories.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {juror.categories.map((category) => (
                      <Badge key={category.public_id} className="gap-1">
                        {category.name}
                        <button
                          type="button"
                          aria-label={`${t.unassignCategory}: ${category.name}`}
                          className="ml-0.5 text-xs text-muted-foreground hover:text-destructive"
                          onClick={() => void handleUnassign(juror, category.public_id)}
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
                {availableCategories.length > 0 && (
                  <div className="grid gap-1 sm:max-w-xs">
                    <Label htmlFor={`assign-category-${juror.public_id}`}>
                      {t.assignCategory}
                    </Label>
                    <Select
                      id={`assign-category-${juror.public_id}`}
                      value=""
                      onChange={(event) => {
                        void handleAssign(juror, event.target.value)
                      }}
                    >
                      <option value="">{t.chooseCategory}</option>
                      {availableCategories.map((category) => (
                        <option key={category.public_id} value={category.public_id}>
                          {category.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {isAddOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.addJuror}
            className="grid w-full max-w-md gap-4 rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <h3 className="text-lg font-semibold">{t.addJuror}</h3>
            <div className="grid gap-2">
              <Label htmlFor="new-juror-email">{t.jurorEmail}</Label>
              <Input
                id="new-juror-email"
                type="email"
                value={newJurorEmail}
                onChange={(event) => setNewJurorEmail(event.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setIsAddOpen(false)
                  setNewJurorEmail('')
                }}
              >
                {t.cancel}
              </Button>
              <Button type="button" disabled={isAdding} onClick={() => void handleAddJuror()}>
                {isAdding ? t.adding : t.addJuror}
              </Button>
            </div>
          </div>
        </div>
      )}

      {jurorToRemove && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.removeJuror}
            className="grid w-full max-w-md gap-4 rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <h3 className="text-lg font-semibold">{t.removeJuror}</h3>
            <p className="text-sm text-muted-foreground">
              {t.confirmRemoveJuror}: {jurorToRemove.user.email}?
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setJurorToRemove(null)}>
                {t.cancel}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                disabled={isRemoving}
                onClick={() => void handleRemoveJuror()}
              >
                {t.removeJuror}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
