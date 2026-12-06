import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert, Button } from '../../../components/ui'
import { useAuth } from '../hooks/useAuth'
import { getRegisterErrorMessage } from '../utils/authMessages'
import { validateRegister, type RegisterErrors } from '../utils/validation'
import { AuthPageLayout } from '../components/AuthPageLayout'
import { FormField } from '../components/FormField'
import { useTranslation } from '../../../i18n/useTranslation'

export function RegisterPage() {
  const { register } = useAuth()
  const { language, t } = useTranslation()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [errors, setErrors] = useState<RegisterErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const validationErrors = validateRegister(name, email, password, confirmPassword, language)
    if (!termsAccepted) validationErrors.terms = t.termsAcceptRequired
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setSubmitError(null)
    setIsSubmitting(true)
    try {
      await register({ name: name.trim(), email: email.trim().toLowerCase(), password })
      navigate('/login', { replace: true, state: { registered: true } })
    } catch (error) {
      setSubmitError(getRegisterErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthPageLayout
      title={t.registrationTitle}
      footerText={t.haveAccount}
      footerLinkText={t.login}
      footerLinkTo="/login"
    >
      {submitError && <Alert variant="error">{submitError}</Alert>}
      <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
        <FormField
          id="register-name"
          label={t.username}
          autoComplete="name"
          value={name}
          error={errors.name}
          onChange={(event) => setName(event.target.value)}
        />
        <FormField
          id="register-email"
          label={t.email}
          type="email"
          autoComplete="email"
          value={email}
          error={errors.email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <FormField
          id="register-password"
          label={t.password}
          type="password"
          autoComplete="new-password"
          value={password}
          error={errors.password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <FormField
          id="register-confirm-password"
          label={t.confirmPassword}
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          error={errors.confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
        <div className="grid gap-2 text-left">
          <div className="flex items-start gap-2">
            <input
              id="register-terms"
              type="checkbox"
              required
              aria-invalid={Boolean(errors.terms)}
              aria-describedby={errors.terms ? 'register-terms-error' : undefined}
              checked={termsAccepted}
              onChange={(event) => setTermsAccepted(event.target.checked)}
              className="mt-1 size-4 shrink-0 cursor-pointer accent-[var(--primary)]"
            />
            <label htmlFor="register-terms" className="text-sm leading-snug">
              {t.termsAccept}{' '}
              <Link to="/terms" className="font-semibold text-primary underline-offset-4 hover:underline">
                {t.termsTitle}
              </Link>
            </label>
          </div>
          {errors.terms && (
            <span id="register-terms-error" className="text-sm text-destructive">
              {errors.terms}
            </span>
          )}
        </div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t.creatingAccount : t.createAccount}
        </Button>
      </form>
    </AuthPageLayout>
  )
}
