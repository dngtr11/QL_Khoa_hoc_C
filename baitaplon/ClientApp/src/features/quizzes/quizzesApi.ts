import { apiClient } from "../../api/axios";
import type { DeleteImpactResponse, ResponseData } from "../../api/types";
import type {
  AttemptResponse,
  AttemptSummary,
  QuestionRequest,
  QuestionResponse,
  QuizRequest,
  QuizResponse,
  SubmitAttemptRequest,
} from "./types";

export async function getQuiz(lessonId: number): Promise<QuizResponse> {
  const { data } = await apiClient.get<ResponseData<QuizResponse>>(`/lessons/${lessonId}/quiz`);
  return data.data;
}

export async function createQuiz(lessonId: number, payload: QuizRequest): Promise<QuizResponse> {
  const { data } = await apiClient.post<ResponseData<QuizResponse>>(
    `/lessons/${lessonId}/quiz`,
    payload
  );
  return data.data;
}

export async function updateQuiz(quizId: number, payload: QuizRequest): Promise<QuizResponse> {
  const { data } = await apiClient.put<ResponseData<QuizResponse>>(`/quizzes/${quizId}`, payload);
  return data.data;
}

export async function getQuizDeleteImpact(quizId: number): Promise<DeleteImpactResponse> {
  const { data } = await apiClient.get<ResponseData<DeleteImpactResponse>>(
    `/quizzes/${quizId}/delete-impact`
  );
  return data.data;
}

// Soft delete. `confirm` must be true when the item still has related data
// (the backend refuses with errorCode 45 otherwise).
export async function deleteQuiz(quizId: number, confirm = false): Promise<void> {
  await apiClient.delete<ResponseData<null>>(`/quizzes/${quizId}`, { params: { confirm } });
}

export async function createQuestion(
  quizId: number,
  payload: QuestionRequest
): Promise<QuestionResponse> {
  const { data } = await apiClient.post<ResponseData<QuestionResponse>>(
    `/quizzes/${quizId}/questions`,
    payload
  );
  return data.data;
}

export async function updateQuestion(
  id: number,
  payload: QuestionRequest
): Promise<QuestionResponse> {
  const { data } = await apiClient.put<ResponseData<QuestionResponse>>(
    `/questions/${id}`,
    payload
  );
  return data.data;
}

export async function getQuestionDeleteImpact(id: number): Promise<DeleteImpactResponse> {
  const { data } = await apiClient.get<ResponseData<DeleteImpactResponse>>(
    `/questions/${id}/delete-impact`
  );
  return data.data;
}

// Soft delete. `confirm` must be true when the item still has related data
// (the backend refuses with errorCode 45 otherwise).
export async function deleteQuestion(id: number, confirm = false): Promise<void> {
  await apiClient.delete<ResponseData<null>>(`/questions/${id}`, { params: { confirm } });
}

export async function startAttempt(quizId: number): Promise<AttemptResponse> {
  const { data } = await apiClient.post<ResponseData<AttemptResponse>>(
    `/quizzes/${quizId}/attempts`
  );
  return data.data;
}

export async function submitAttempt(
  id: number,
  payload: SubmitAttemptRequest
): Promise<AttemptResponse> {
  const { data } = await apiClient.post<ResponseData<AttemptResponse>>(
    `/attempts/${id}/submit`,
    payload
  );
  return data.data;
}

export async function getAttempt(id: number): Promise<AttemptResponse> {
  const { data } = await apiClient.get<ResponseData<AttemptResponse>>(`/attempts/${id}`);
  return data.data;
}

export async function getMyAttempts(quizId: number): Promise<AttemptSummary[]> {
  const { data } = await apiClient.get<ResponseData<AttemptSummary[]>>(
    `/quizzes/${quizId}/attempts/my`
  );
  return data.data;
}
