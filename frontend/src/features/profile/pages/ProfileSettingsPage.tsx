import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, Input, Label, Select } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import { useAuth, type Language } from '../../auth'
import { sendPasswordResetLink } from '../api/profileApi'
import { NotificationPreferencesPanel } from '../../notification-preferences'
import { MyCertificatesPanel } from '../../certificates'

export function ProfileSettingsPage() {
  const { user, updateSettings } = useAuth()
  const { t } = useTranslation()
  const [name, setName] = useState(user?.name ?? '')
  const [language, setLanguage] = useState<Language>(user?.language ?? 'pl')
  const [isSaving, setIsSaving] = useState(false)
  const [isSendingPasswordLink, setIsSendingPasswordLink] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    setName(user.name)
    setLanguage(user.language)
  }, [user])

  if (!user) return null
  const userEmail = user.email

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSaving(true)
    setMessage(null)
    setError(null)
    try {
      await updateSettings({ name, language })
      setMessage(t.settingsSaved)
    } catch {
      setError(t.settingsError)
    } finally {
      setIsSaving(false)
    }
  }

  async function requestPasswordChange() {
    setIsSendingPasswordLink(true)
    setMessage(null)
    setError(null)
    try {
      await sendPasswordResetLink(userEmail)
      setMessage(t.passwordLinkSent)
    } catch {
      setError(t.passwordLinkError)
    } finally {
      setIsSendingPasswordLink(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <nav
        className="mb-6 flex flex-wrap items-center justify-between gap-4"
        aria-label={t.settings}
      >
        <Link to="/profile" className="text-sm font-medium text-primary hover:underline">
          {t.backToProfile}
        </Link>
      </nav>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1">
          <span className="text-xs font-semibold uppercase tracking-widest text-primary">
            {t.yourProfile}
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">{t.accountSettings}</h1>
        </div>
      </div>
      <Card className="grid max-w-2xl gap-6 p-6 shadow-sm">
        <form className="grid gap-5" onSubmit={saveSettings}>
          <div className="grid gap-2">
            <Label htmlFor="profile-name">{t.username}</Label>
            <Input
              id="profile-name"
              value={name}
              minLength={3}
              maxLength={100}
              required
              autoComplete="username"
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="profile-language">{t.language}</Label>
            <Select
              id="profile-language"
              value={language}
              onChange={(event) => setLanguage(event.target.value as Language)}
            >
              <option value="pl">{t.polish}</option>
              <option value="en">{t.english}</option>
            </Select>
          </div>
          <div>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? t.saving : t.saveSettings}
            </Button>
          </div>
        </form>
        <div className="grid gap-2 border-t border-border pt-6">
          <h2 className="text-lg font-semibold tracking-tight">{t.password}</h2>
          <p className="text-sm text-muted-foreground">{t.passwordDescription}</p>
          <div>
            <Button
              type="button"
              variant="ghost"
              disabled={isSendingPasswordLink}
              onClick={() => void requestPasswordChange()}
            >
              {isSendingPasswordLink ? t.sending : t.sendPasswordLink}
            </Button>
          </div>
        </div>
        <div className="grid gap-2 border-t border-border pt-6">
          <NotificationPreferencesPanel />
        </div>
        <div className="grid gap-2 border-t border-border pt-6">
          <MyCertificatesPanel />
        </div>
        {message && <Alert>{message}</Alert>}
        {error && <Alert variant="error">{error}</Alert>}
      </Card>
    </main>
  )
}
