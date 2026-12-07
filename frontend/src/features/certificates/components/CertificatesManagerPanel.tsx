import { useEffect, useState } from 'react'
import {
  Alert,
  Button,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'
import type { CertificateSummary } from '../types'
import {
  generateCertificates,
  listHackathonCertificates,
} from '../api/certificatesApi'

interface CertificatesManagerPanelProps {
  hackathonPublicId: string
}

export function CertificatesManagerPanel({
  hackathonPublicId,
}: CertificatesManagerPanelProps) {
  const { language, t } = useTranslation()
  const [items, setItems] = useState<CertificateSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [generateResult, setGenerateResult] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)

    async function loadCertificates() {
      try {
        const data = await listHackathonCertificates(
          hackathonPublicId,
          controller.signal,
        )
        if (!controller.signal.aborted) setItems(data.items)
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        if (!controller.signal.aborted) setLoadError(t.certificatesLoadError)
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadCertificates()
    return () => controller.abort()
  }, [hackathonPublicId, language, requestVersion, t.certificatesLoadError])

  async function handleGenerate() {
    setIsGenerating(true)
    setGenerateError(null)
    setGenerateResult(null)
    try {
      const result = await generateCertificates(hackathonPublicId)
      setGenerateResult(
        `${t.certificatesCreatedLabel}: ${result.created}, ${t.certificatesSkippedLabel}: ${result.skipped}`,
      )
      setItems(
        await listHackathonCertificates(hackathonPublicId).then(
          (data) => data.items,
        ),
      )
    } catch {
      setGenerateError(t.certificatesGenerateError)
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <section aria-labelledby="certificates-manager-heading" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="certificates-manager-heading" className="text-xl font-semibold tracking-tight">
          {t.certificatesTitle}
        </h2>
        <Button
          type="button"
          disabled={isGenerating}
          onClick={() => void handleGenerate()}
        >
          {isGenerating ? t.certificatesGenerating : t.certificatesGenerate}
        </Button>
      </div>

      {generateResult && <Alert>{generateResult}</Alert>}
      {generateError && <Alert variant="error">{generateError}</Alert>}

      {isLoading && (
        <Spinner
          label={language === 'en' ? 'Loading certificates…' : 'Ładowanie certyfikatów…'}
        />
      )}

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

      {!isLoading && !loadError && items.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.certificatesEmpty}</p>
      )}

      {!isLoading && !loadError && items.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.certificatesRecipient}</TableHead>
              <TableHead>{t.certificatesIssuedAt}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.public_id}>
                <TableCell>{item.recipient_name}</TableCell>
                <TableCell>
                  {new Date(item.issued_at).toLocaleDateString(
                    language === 'en' ? 'en-US' : 'pl-PL',
                    { day: 'numeric', month: 'long', year: 'numeric' },
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  )
}
