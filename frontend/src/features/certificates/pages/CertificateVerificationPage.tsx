import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert, Badge, Card, Spinner } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import { ApiError } from '../../../lib/api/client'
import type { CertificateDetail } from '../types'
import { getCertificateDetail } from '../api/certificatesApi'

export function CertificateVerificationPage() {
  const { language, t } = useTranslation()
  const { certificateId } = useParams()
  const [certificate, setCertificate] = useState<CertificateDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadCertificate() {
      if (!certificateId) {
        setNotFound(true)
        setIsLoading(false)
        return
      }
      try {
        const data = await getCertificateDetail(certificateId, controller.signal)
        if (!controller.signal.aborted) setCertificate(data)
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (error instanceof ApiError && error.status === 404) {
          if (!controller.signal.aborted) setNotFound(true)
        } else if (!controller.signal.aborted) {
          setLoadError(
            language === 'en'
              ? 'Could not load the certificate. Try again.'
              : 'Nie udało się pobrać certyfikatu. Spróbuj ponownie.',
          )
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadCertificate()
    return () => controller.abort()
  }, [certificateId, language])

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <Link to="/hackathons" className="text-sm font-medium text-primary hover:underline">
          {t.backToHackathons}
        </Link>
      </div>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">
        {t.certificateVerificationTitle}
      </h1>

      {isLoading && (
        <Spinner
          label={language === 'en' ? 'Loading certificate…' : 'Ładowanie certyfikatu…'}
        />
      )}

      {notFound && <Alert variant="error">{t.certificateNotFound}</Alert>}
      {loadError && <Alert variant="error">{loadError}</Alert>}

      {certificate && (
        <Card className="grid gap-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">{certificate.recipient_name}</h2>
            <Badge variant="success">{t.certificateValid}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {t.certificateHackathonLabel}: {certificate.hackathon_name}
          </p>
          <p className="text-sm text-muted-foreground">
            {t.certificatesIssuedAt}:{' '}
            {new Date(certificate.issued_at).toLocaleDateString(
              language === 'en' ? 'en-US' : 'pl-PL',
              { day: 'numeric', month: 'long', year: 'numeric' },
            )}
          </p>
        </Card>
      )}
    </main>
  )
}
