import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getCertificateDetail } from '../api/certificatesApi'
import { CertificateVerificationPage } from './CertificateVerificationPage'

vi.mock('../api/certificatesApi', () => ({
  getCertificateDetail: vi.fn(),
}))

describe('CertificateVerificationPage', () => {
  beforeEach(() => vi.resetAllMocks())

  it('renders the certificate detail from the public endpoint', async () => {
    vi.mocked(getCertificateDetail).mockResolvedValue({
      public_id: 'cert-1',
      recipient_name: 'Jan Kowalski',
      hackathon_name: 'Test Hackathon',
      issued_at: '2026-12-01T12:00:00Z',
    })

    render(
      <MemoryRouter initialEntries={['/certificates/cert-1']}>
        <Routes>
          <Route
            path="/certificates/:certificateId"
            element={<CertificateVerificationPage />}
          />
        </Routes>
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: 'Weryfikacja certyfikatu' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Jan Kowalski')).toBeInTheDocument()
    expect(screen.getByText('Hackathon: Test Hackathon')).toBeInTheDocument()
    expect(screen.getByText('Ważny')).toBeInTheDocument()
    expect(
      screen.getByText(/Data wystawienia:/),
    ).toBeInTheDocument()
  })

  it('shows the not-found message for an unknown certificate', async () => {
    const { ApiError } = await import('../../../lib/api/client')
    vi.mocked(getCertificateDetail).mockRejectedValue(
      new ApiError(404, { error_code: 'CERTIFICATE_NOT_FOUND' }),
    )

    render(
      <MemoryRouter initialEntries={['/certificates/cert-unknown']}>
        <Routes>
          <Route
            path="/certificates/:certificateId"
            element={<CertificateVerificationPage />}
          />
        </Routes>
      </MemoryRouter>,
    )

    expect(
      await screen.findByText('Nie znaleziono certyfikatu o podanym adresie.'),
    ).toBeInTheDocument()
  })
})
