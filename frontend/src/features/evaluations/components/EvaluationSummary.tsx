import type { TaskSubmissionEvaluation } from '../../registration/types'
import type { TaskCriterion } from '../../registration/types'

export function EvaluationSummary({ evaluation, criteria = [] }: {
  evaluation: TaskSubmissionEvaluation | null
  criteria?: TaskCriterion[]
}) {
  if (!evaluation) return <p className="text-sm text-muted-foreground">Oczekuje na ocenę.</p>
  const maximum = criteria.reduce((total, criterion) => total + criterion.max_points, 0)
  return (
    <div className="space-y-2 text-sm">
      <p className="font-medium">Ocena: {evaluation.score}{maximum > 0 ? ` / ${maximum}` : ''}</p>
      {evaluation.criterion_scores.length > 0 && <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
        {evaluation.criterion_scores.map((item) => <li key={item.criterion_index}>
          {criteria[item.criterion_index]?.name ?? `Kryterium ${item.criterion_index + 1}`}: {item.points}
          {criteria[item.criterion_index] ? ` / ${criteria[item.criterion_index].max_points}` : ''}
        </li>)}
      </ul>}
      <p className="whitespace-pre-wrap break-words">Feedback: {evaluation.feedback || 'Brak feedbacku.'}</p>
    </div>
  )
}
