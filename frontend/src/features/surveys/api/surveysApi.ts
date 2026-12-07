import type {
  Survey,
  SurveyCreatePayload,
  SurveyList,
  SurveyResults,
  SurveySubmitPayload,
  SurveyUpdatePayload,
} from '../types'
import { apiRequest } from '../../../lib/api/client'

export function createSurvey(
  hackathonPublicId: string,
  data: SurveyCreatePayload,
) {
  return apiRequest<Survey>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/surveys`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function listHackathonSurveys(
  hackathonPublicId: string,
  signal?: AbortSignal,
) {
  return apiRequest<SurveyList>(
    `/api/hackathons/${encodeURIComponent(hackathonPublicId)}/surveys`,
    { signal },
  )
}

export function listMySurveys(signal?: AbortSignal) {
  return apiRequest<SurveyList>('/api/me/surveys', { signal })
}

export function updateSurvey(surveyPublicId: string, data: SurveyUpdatePayload) {
  return apiRequest<Survey>(
    `/api/surveys/${encodeURIComponent(surveyPublicId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function deleteSurvey(surveyPublicId: string) {
  return apiRequest<void>(
    `/api/surveys/${encodeURIComponent(surveyPublicId)}`,
    { method: 'DELETE' },
  )
}

export function submitSurveyResponse(
  surveyPublicId: string,
  data: SurveySubmitPayload,
) {
  return apiRequest<void>(
    `/api/surveys/${encodeURIComponent(surveyPublicId)}/responses`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  )
}

export function getSurveyResults(surveyPublicId: string, signal?: AbortSignal) {
  return apiRequest<SurveyResults>(
    `/api/surveys/${encodeURIComponent(surveyPublicId)}/results`,
    { signal },
  )
}
