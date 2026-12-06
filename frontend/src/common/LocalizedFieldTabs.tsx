import type { ReactNode } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui'
import { useTranslation } from '../i18n/useTranslation'

interface LocalizedFieldTabsProps {
  pl: ReactNode
  en: ReactNode
}

export function LocalizedFieldTabs({ pl, en }: LocalizedFieldTabsProps) {
  const { t } = useTranslation()

  return (
    <Tabs defaultValue="pl" className="gap-3">
      <TabsList>
        <TabsTrigger value="pl">{t.polish}</TabsTrigger>
        <TabsTrigger value="en">{t.english}</TabsTrigger>
      </TabsList>
      <TabsContent value="pl">{pl}</TabsContent>
      <TabsContent value="en">{en}</TabsContent>
    </Tabs>
  )
}
