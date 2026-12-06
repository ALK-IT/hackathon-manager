import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Card, CardContent, CardHeader } from '../../../components/ui'
import { useTranslation } from '../../../i18n/useTranslation'

export function TermsPage() {
  const { t } = useTranslation()

  return (
    <main className="min-h-screen bg-background p-4 sm:p-6">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-4">
          <Link
            to="/hackathons"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t.termsBack}
          </Link>
        </div>
        <p className="mb-2 text-center text-xs font-bold uppercase tracking-[0.2em] text-primary">
          Hackathon Manager
        </p>
        <Card className="border-b-4 border-primary shadow-lg">
          <CardHeader>
            <h1 className="text-xl font-bold uppercase tracking-wide sm:text-2xl">{t.termsTitle}</h1>
          </CardHeader>
          <CardContent className="grid gap-6">
            <p className="text-sm italic text-muted-foreground">{t.termsIntro}</p>
            <section className="grid gap-2">
              <h2 className="text-base font-bold">{t.termsSection1Title}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{t.termsSection1Body}</p>
            </section>
            <section className="grid gap-2">
              <h2 className="text-base font-bold">{t.termsSection2Title}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{t.termsSection2Body}</p>
            </section>
            <section className="grid gap-2">
              <h2 className="text-base font-bold">{t.termsSection3Title}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{t.termsSection3Body}</p>
            </section>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
