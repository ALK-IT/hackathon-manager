import { getAttendanceTeams } from '../api/attendanceApi'
import { AttendancePagedList } from './AttendancePagedList'

export function AttendanceTeamsList({ hackathonPublicId }: { hackathonPublicId: string }) {
  return (
    <AttendancePagedList hackathonPublicId={hackathonPublicId} loadPage={getAttendanceTeams}
      label="Lista drużyn" emptyMessage="Brak drużyn.">
      {(teams) => (
        <div className="grid gap-4">
          {teams.map((team) => (
            <section className="rounded-lg border border-border p-4" key={team.public_id} aria-label={`Drużyna ${team.name}`}>
              <h2 className="mb-2 text-base font-semibold tracking-tight">{team.name}</h2>
              {team.participants.length === 0 ? <p className="text-sm text-muted-foreground">Brak zaakceptowanych członków.</p> : (
                <ul className="list-disc space-y-1 pl-5 text-sm">{team.participants.map((member) => <li key={member.public_id}>{member.name}</li>)}</ul>
              )}
            </section>
          ))}
        </div>
      )}
    </AttendancePagedList>
  )
}
