import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  generateCertificates,
  listHackathonCertificates,
} from '../api/certificatesApi'
import { CertificatesManagerPanel } from './CertificatesManagerPanel'

vi.mock('../api/certificatesApi', () => ({
  generateCertificates: vi.fn(),
  listHackathonCertificates: vi.fn(),
}))

describe('CertificatesManagerPanel', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(listHackathonCertificates).mockResolvedValue({ items: [] })
  })

  it('generates certificates and shows the result, then lists them', async () => {
    vi.mocked(generateCertificates).mockResolvedValue({ created: 2, skipped: 1 })
    render(<CertificatesManagerPanel hackathonPublicId="hackathon-id" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Generuj certyfikaty' }))

    await waitFor(() =>
      expect(generateCertificates).toHaveBeenCalledWith('hackathon-id'),
    )
    expect(await screen.findByText('Utworzono: 2, pominięto: 1')).toBeInTheDocument()
    expect(listHackathonCertificates).toHaveBeenCalledTimes(2)
  })

  it('renders the issued certificates list', async () => {
    vi.mocked(listHackathonCertificates).mockResolvedValue({
      items: [
        {
          public_id: 'cert-1',
          recipient_name: 'Jan Kowalski',
          issued_at: '2026-12-01T12:00:00Z',
        },
        {
          public_id: 'cert-2',
          recipient_name: 'Anna Nowak',
          issued_at: '2026-12-02T12:00:00Z',
        },
      ],
    })
    render(<CertificatesManagerPanel hackathonPublicId="hackathon-id" />)

    expect(await screen.findByText('Jan Kowalski')).toBeInTheDocument()
    expect(screen.getByText('Anna Nowak')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Odbiorca' })).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Data wystawienia' }),
    ).toBeInTheDocument()
  })

  it('shows the empty state when no certificates exist', async () => {
    render(<CertificatesManagerPanel hackathonPublicId="hackathon-id" />)

    expect(
      await screen.findByText('Brak wystawionych certyfikatów.'),
    ).toBeInTheDocument()
  })
})
