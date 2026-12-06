import { ResourceAssignmentControls } from '../../resources/components/ResourceAssignmentControls'
import type { AttendanceParticipant } from '../types'
import { AttendancePresenceStatus } from './AttendancePresenceStatus'

interface AttendanceTeamGroupProps {
  name: string
  participants: AttendanceParticipant[]
  hackathonPublicId: string
}

export function AttendanceTeamGroup({
  name,
  participants,
  hackathonPublicId,
}: AttendanceTeamGroupProps) {
  return (
    <section className="rounded-lg border border-border p-4" aria-label={`Drużyna ${name}`}>
      <h2 className="text-base font-semibold tracking-tight">{name}</h2>
      {hackathonPublicId && participants[0]?.team && (
        <a className="text-sm text-primary underline-offset-4 hover:underline" href={`/hackathons/${encodeURIComponent(hackathonPublicId)}/solutions?team=${encodeURIComponent(participants[0].team.public_id)}`}>
          Zobacz rozwiązania
        </a>
      )}
      <ul className="list-disc space-y-3 pl-5">
        {participants.map((item) => (
          <li key={item.registration_public_id} className="flex flex-wrap items-center justify-between gap-1">
            <div className="flex flex-col gap-0.5 text-sm">
              <strong>{item.participant.name}</strong>
              <span className="text-muted-foreground">{item.participant.email}</span>
              <AttendancePresenceStatus isPresent={item.is_present} />
            </div>
            <ResourceAssignmentControls hackathonPublicId={hackathonPublicId} registrationPublicId={item.registration_public_id} />
          </li>
        ))}
      </ul>
    </section>
  )
}
