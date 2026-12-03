export type QuestionType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";

export const QUESTION_TYPES: QuestionType[] = [
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "SHORT_ANSWER",
];

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SINGLE_CHOICE: "Một đáp án đúng",
  MULTIPLE_CHOICE: "Nhiều đáp án đúng",
  TRUE_FALSE: "Đúng / Sai",
  SHORT_ANSWER: "Điền đáp án ngắn",
};

export type AttemptStatus = "IN_PROGRESS" | "SUBMITTED" | "GRADED";

// Matches com.project.coursemanagement.response.AnswerResponse
export interface AnswerResponse {
  id: number;
  content: string;
  // null = hidden from the caller right now (student mid-attempt); populated
  // for the instructor editor and for a GRADED attempt review.
  isCorrect: boolean | null;
}

// Matches com.project.coursemanagement.response.QuestionResponse
export interface QuestionResponse {
  id: number;
  quizId: number;
  content: string;
  type: QuestionType;
  orderIndex: number | null;
  points: number | null;
  answers: AnswerResponse[];
}

// Matches com.project.coursemanagement.response.QuizResponse
export interface QuizResponse {
  id: number;
  lessonId: number;
  title: string;
  passScore: number | null;
  timeLimitMinutes: number | null;
  maxAttempts: number | null;
  questions: QuestionResponse[];
}

// Matches com.project.coursemanagement.response.AttemptQuestion
export interface AttemptQuestion extends QuestionResponse {
  selectedAnswerIds: number[]; // what the student picked (empty on a fresh attempt)
  textAnswer: string | null; // student's free-text answer for SHORT_ANSWER (null/unused otherwise)
  correct: boolean | null; // was this question answered correctly - null until GRADED
}

// Matches com.project.coursemanagement.response.AttemptResponse
export interface AttemptResponse {
  id: number;
  quizId: number;
  quizTitle: string;
  status: AttemptStatus;
  score: number | null; // 0-100, null until GRADED
  passScore: number | null;
  passed: boolean | null; // null until GRADED
  timeLimitMinutes: number | null;
  startedAt: string;
  submittedAt: string | null;
  questions: AttemptQuestion[];
}

// Matches com.project.coursemanagement.response.AttemptSummary
export interface AttemptSummary {
  id: number;
  status: string;
  score: number | null;
  passed: boolean | null;
  startedAt: string;
  submittedAt: string | null;
}

// ---- Requests ----

// Matches com.project.coursemanagement.request.QuizRequest
// (body for POST /lessons/{lessonId}/quiz and PUT /quizzes/{id})
export interface QuizRequest {
  title: string;
  passScore?: number;
  timeLimitMinutes?: number;
  maxAttempts?: number;
}

// Matches com.project.coursemanagement.request.AnswerRequest
export interface AnswerRequest {
  content: string;
  isCorrect: boolean;
}

// Matches com.project.coursemanagement.request.QuestionRequest
// (body for POST /quizzes/{quizId}/questions and PUT /questions/{id})
export interface QuestionRequest {
  content: string;
  type: QuestionType;
  orderIndex?: number;
  points?: number;
  answers: AnswerRequest[];
}

// Matches com.project.coursemanagement.request.SubmitAttemptRequest
export interface SubmitAnswerRequest {
  questionId: number;
  selectedAnswerIds?: number[]; // SINGLE_CHOICE / MULTIPLE_CHOICE / TRUE_FALSE
  textAnswer?: string; // SHORT_ANSWER
}

export interface SubmitAttemptRequest {
  answers: SubmitAnswerRequest[];
}
