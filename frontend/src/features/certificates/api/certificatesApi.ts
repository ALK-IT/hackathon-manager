import type {
  CertificateDetail,
  CertificateGenerateResult,
  CertificateList,
} from '../types'
import { apiRequest, downloadApiFile } from '../../../lib/api/client'

export function generateCertificates(hackathonPublicId: string) {
  return apiRequest<CertificateGenerateResult>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/certificates/generate`,
    { method: 'POST' },
  )
}

export function listHackathonCertificates(
  hackathonPublicId: string,
  signal?: AbortSignal,
) {
  return apiRequest<CertificateList>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/certificates`,
    { signal },
  )
}

export function listMyCertificates(signal?: AbortSignal) {
  return apiRequest<CertificateList>('/api/me/certificates', { signal })
}

export function getCertificateDetail(
  certificatePublicId: string,
  signal?: AbortSignal,
) {
  return apiRequest<CertificateDetail>(
    `/api/certificates/${encodeURIComponent(certificatePublicId)}`,
    { signal },
  )
}

export function downloadCertificatePdf(certificatePublicId: string) {
  return downloadApiFile(
    `/api/certificates/${encodeURIComponent(certificatePublicId)}/pdf`,
    `certificate-${certificatePublicId}.pdf`,
  )
}
