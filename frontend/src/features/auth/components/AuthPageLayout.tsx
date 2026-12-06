import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Card, CardContent, CardHeader } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'

interface AuthPageLayoutProps {
  title: string
  children: ReactNode
  footerText: string
  footerLinkText: string
  footerLinkTo: string
}

export function AuthPageLayout({
  title,
  children,
  footerText,
  footerLinkText,
  footerLinkTo,
}: AuthPageLayoutProps) {
  const { t } = useTranslation()

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4 sm:p-6">
      <div className="w-full max-w-md">
        <div className="mb-4">
          <Link
            to="/hackathons"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t.back}
          </Link>
        </div>
        <p className="mb-2 text-center text-xs font-bold uppercase tracking-[0.2em] text-primary">
          Hackathon Manager
        </p>
        <Card className="border-b-4 border-primary shadow-lg">
          <CardHeader>
            <h1 className="text-xl font-bold uppercase tracking-wide sm:text-2xl">{title}</h1>
          </CardHeader>
          <CardContent className="grid gap-4">
            {children}
            <p className="border-t border-border pt-4 text-sm text-muted-foreground">
              {footerText}{' '}
              <Link to={footerLinkTo} className="font-semibold text-primary underline-offset-4 hover:underline">
                {footerLinkText}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
