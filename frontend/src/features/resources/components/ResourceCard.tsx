import { Alert, Badge, Card } from '../../../components/ui'
import { revealResourceValue } from '../api/resourcesApi'
import type { MyResource, ResourceMetadataValue } from '../types'
import { ResourceSecret } from './ResourceSecret'

interface ResourceCardProps {
  resource: MyResource
  hackathonPublicId: string
}

const targetLabels = {
  individual: 'Indywidualny',
  team: 'Drużynowy',
} as const

function formatMetadataValue(value: ResourceMetadataValue): string {
  if (value === null) return '—'
  if (typeof value === 'boolean') return value ? 'Tak' : 'Nie'
  return String(value)
}

export function ResourceCard({ resource, hackathonPublicId }: ResourceCardProps) {
  const metadata = Object.entries(resource.metadata)

  return (
    <li>
      <Card className="grid gap-4 p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <h2 className="text-lg font-semibold tracking-tight">{resource.name}</h2>
            <p className="text-sm text-muted-foreground">Hackathon: {resource.hackathon.name}</p>
          </div>
          <Badge variant="outline">{targetLabels[resource.target]}</Badge>
        </div>

        <p className="text-sm text-muted-foreground">Typ: Klucz API</p>
        <p className="text-sm text-muted-foreground">Status: {resource.is_revoked ? 'cofnięty' : 'aktywny'}</p>

        {metadata.length > 0 && (
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            {metadata.map(([key, value]) => (
              <div key={key}>
                <dt className="text-muted-foreground">{key}</dt>
                <dd className="font-medium">{formatMetadataValue(value)}</dd>
              </div>
            ))}
          </dl>
        )}

        {resource.is_revoked ? (
          <Alert variant="error">Zasób został cofnięty przez organizatora.</Alert>
        ) : (
          <ResourceSecret
            onReveal={() => revealResourceValue(resource.public_id, hackathonPublicId)}
          />
        )}
      </Card>
    </li>
  )
}
