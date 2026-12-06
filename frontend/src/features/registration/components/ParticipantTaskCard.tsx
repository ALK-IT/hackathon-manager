import { type FormEvent, useState } from 'react'
import { Alert, Button, Card, Input, Label } from '../../../components/ui'
import { saveTaskSubmission } from '../api/registrationApi'
import type { ParticipantTask, TaskSubmission } from '../types'
import { getTaskSubmissionErrorMessage } from '../utils/registrationMessages'
import { useTranslation } from '../../../i18n/useTranslation'

interface ParticipantTaskCardProps {
  hackathonPublicId: string
  task: ParticipantTask
  canSubmit: boolean
  submissionsClosed: boolean
}

export function ParticipantTaskCard({
  hackathonPublicId,
  task,
  canSubmit,
  submissionsClosed,
}: ParticipantTaskCardProps) {
  const { language, t } = useTranslation()
  const [githubUrl, setGithubUrl] = useState(task.submission?.github_url ?? '')
  const [submission, setSubmission] = useState<TaskSubmission | null>(task.submission)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSaving(true)
    setSaveError(null)
    setSaveMessage(null)

    try {
      const savedSubmission = await saveTaskSubmission(
        hackathonPublicId,
        task.public_id,
        githubUrl,
      )
      setSubmission(savedSubmission)
      setGithubUrl(savedSubmission.github_url)
      setSaveMessage(t.solutionSaved)
    } catch (error) {
      setSaveError(getTaskSubmissionErrorMessage(error, language))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card className="grid gap-4 p-6">
      <h3 className="text-lg font-semibold">{task.title}</h3>
      <p className="text-sm text-muted-foreground">{task.description}</p>
      {task.criteria.length > 0 && <section aria-label={language === 'en' ? 'Evaluation criteria' : 'Kryteria oceny'} className="grid gap-2">
        <h4 className="font-medium">{language === 'en' ? 'Evaluation criteria' : 'Kryteria oceny'}</h4>
        <ul className="grid gap-1 text-sm text-muted-foreground">
          {task.criteria.map((criterion, index) => <li key={`${criterion.name}-${index}`}>
            <strong>{criterion.name}</strong> — {criterion.max_points} {language === 'en' ? 'points' : 'pkt'}
            {criterion.description && <p>{criterion.description}</p>}
          </li>)}
        </ul>
      </section>}

      {submission && (
        <p>
          {t.solution}:{' '}
          <a href={submission.github_url} target="_blank" rel="noreferrer">
            {submission.github_url}
          </a>
        </p>
      )}

      {canSubmit && !submissionsClosed && (
        <form className="grid gap-2" onSubmit={handleSubmit}>
          <Label htmlFor={`github-url-${task.public_id}`}>{t.githubSolutionLink}</Label>
          <Input
            id={`github-url-${task.public_id}`}
            type="url"
            value={githubUrl}
            onChange={(event) => setGithubUrl(event.target.value)}
            placeholder="https://github.com/username/repository"
            required
          />
          <Button type="submit" disabled={isSaving} variant="ghost">
            {isSaving ? t.saving : submission ? t.updateLink : t.submitLink}
          </Button>
        </form>
      )}

      {canSubmit && submissionsClosed && <p>{t.submissionsClosed}</p>}
      {saveError && <Alert variant="error">{saveError}</Alert>}
      {saveMessage && <Alert variant="info">{saveMessage}</Alert>}
    </Card>
  )
}
