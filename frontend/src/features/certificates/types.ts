export interface CertificateSummary {
  public_id: string
  recipient_name: string
  issued_at: string
}

export interface CertificateList {
  items: CertificateSummary[]
}

export interface CertificateGenerateResult {
  created: number
  skipped: number
}

export interface CertificateDetail {
  public_id: string
  recipient_name: string
  hackathon_name: string
  issued_at: string
}
