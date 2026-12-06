import { Card } from '../../../components/ui'
import type { ParticipantTask } from '../../registration/types'
import { EvaluationSummary } from './EvaluationSummary'

export function ParticipantResults({ tasks }: { tasks: ParticipantTask[] }) {
  return (
    <section className="space-y-4" aria-label="Wyniki drużyny">
      <h2 className="text-lg font-semibold tracking-tight">Wyniki drużyny</h2>
      {tasks.length === 0 && <p className="text-sm text-muted-foreground">Brak opublikowanych zadań.</p>}
      {tasks.map((task) => <Card key={task.public_id} className="space-y-2 p-6">
        <h3 className="font-semibold tracking-tight">{task.title}</h3>
        <p className="text-sm text-muted-foreground">{task.description}</p>
        {task.submission ? <>
          <a className="break-all text-sm text-primary underline-offset-4 hover:underline" href={task.submission.github_url} target="_blank" rel="noreferrer">{task.submission.github_url}</a>
          <EvaluationSummary evaluation={task.submission.evaluation} criteria={task.criteria} />
        </> : <p className="text-sm text-muted-foreground">Nie przesłano rozwiązania.</p>}
      </Card>)}
    </section>
  )
}
