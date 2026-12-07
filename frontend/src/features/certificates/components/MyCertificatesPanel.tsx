import { useEffect, useState } from 'react'
import { Alert, Button, Spinner } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import type { CertificateSummary } from '../types'
import { downloadCertificatePdf, listMyCertificates } from '../api/certificatesApi'

export function MyCertificatesPanel() {
  const { language, t } = useTranslation()
  const [items, setItems] = useState<CertificateSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadCertificates() {
      try {
        const data = await listMyCertificates(controller.signal)
        if (!controller.signal.aborted) setItems(data.items)
      } catch {
        if (!controller.signal.aborted) setLoadError(t.certificatesLoadError)
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadCertificates()
    return () => controller.abort()
  }, [language, t.certificatesLoadError])

  async function handleDownload(certificate: CertificateSummary) {
    setBusyId(certificate.public_id)
    setDownloadError(null)
    try {
      await downloadCertificatePdf(certificate.public_id)
    } catch {
      setDownloadError(t.certificatesDownloadError)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section aria-labelledby="my-certificates-heading" className="grid gap-3">
      <h2 id="my-certificates-heading" className="text-lg font-semibold tracking-tight">
        {t.certificatesTitle}
      </h2>

      {isLoading && (
        <Spinner label={language === 'en' ? 'Loading certificates…' : 'Ładowanie certyfikatów…'} />
      )}
      {loadError && <Alert variant="error">{loadError}</Alert>}
      {downloadError && <Alert variant="error">{downloadError}</Alert>}

      {!isLoading && !loadError && items.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.certificatesEmpty}</p>
      )}

      {!isLoading && !loadError && items.length > 0 && (
        <ul className="grid gap-2">
          {items.map((certificate) => (
            <li
              key={certificate.public_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3"
            >
              <span className="text-sm font-medium">{certificate.recipient_name}</span>
              <span className="text-xs text-muted-foreground">
                {new Date(certificate.issued_at).toLocaleDateString(
                  language === 'en' ? 'en-US' : 'pl-PL',
                  { day: 'numeric', month: 'long', year: 'numeric' },
                )}
              </span>
              <Button
                type="button"
                variant="ghost"
                disabled={busyId === certificate.public_id}
                onClick={() => void handleDownload(certificate)}
              >
                {t.certificatesDownloadPdf}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
