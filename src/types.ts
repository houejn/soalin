import type { Timestamp } from "firebase/firestore";

export type Role = "examiner" | "student";

export type QuestionType =
  | "multiple_choice"
  | "multiple_choice_complex"
  | "matching"
  | "true_false"
  | "short_answer"
  | "essay";

export interface Subject {
  id: string;
  name: string;
  questionCount: number;
}

export interface Exam {
  id: string;
  ownerUid: string;
  ownerName: string;
  ownerHandle: string;
  title: string;
  titleLower: string;
  description: string;
  subjects: Subject[];
  questionCount: number;
  maxScore: number;
  durationMinutes: number;
  visibility: "public" | "unlisted";
  typeCounts: Partial<Record<QuestionType, number>>;
  nextOrder: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PublicQuestion {
  id: string;
  order: number;
  type: QuestionType;
  subjectId: string;
  subjectName: string;
  prompt: string;
  options?: string[];
  left?: string[];
  right?: string[];
  points: number;
}

export interface QuestionKey {
  type: QuestionType;
  correctIndex?: number;
  correctIndices?: number[];
  matches?: Record<string, string>;
  correctBoolean?: boolean;
  reference?: string;
  accepted?: string[];
  rubric?: string[];
  explanation?: string;
}

export interface UserStats {
  attempts: number;
  totalScore: number;
  totalMax: number;
  lastPercentage?: number;
  lastGradedAt?: Timestamp | null;
}

export interface UserProfile {
  uid: string;
  handle: string;
  handleLower: string;
  displayName: string;
  displayNameLower: string;
  role: Role;
  bio: string;
  photoURL: string;
  friends: string[];
  stats: UserStats;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type AttemptStatus = "in_progress" | "graded";

export interface ReviewItem {
  id: string;
  order: number;
  subjectId: string;
  subjectName: string;
  type: QuestionType;
  typeLabel: string;
  prompt: string;
  options: string[];
  left: string[];
  right: string[];
  points: number;
  studentAnswer: unknown;
  studentAnswerText: string;
  correctAnswer: string;
  explanation: string;
  rubric: string[];
  score: number;
  status: "correct" | "partial" | "wrong" | "blank";
  feedback: string;
  source: "ai" | "objective" | "blank";
}

export interface SubjectScore {
  subjectId: string;
  subjectName: string;
  score: number;
  maxScore: number;
  percentage: number;
  questionCount: number;
}

export interface Attempt {
  id: string;
  studentUid: string;
  studentName: string;
  studentHandle: string;
  examId: string;
  examOwnerUid: string;
  examOwnerName: string;
  examOwnerHandle: string;
  examTitle: string;
  subjects: Subject[];
  questionCount: number;
  maxScore: number;
  durationMinutes: number;
  status: AttemptStatus;
  answers: Record<string, unknown>;
  startedAt: Timestamp | null;
  updatedAt: Timestamp | null;
  submittedAt?: Timestamp | null;
  score?: number;
  percentage?: number;
  correctCount?: number;
  partialCount?: number;
  wrongCount?: number;
  blankCount?: number;
  subjectScores?: SubjectScore[];
  overallFeedback?: string;
  review?: ReviewItem[];
  reviewCount?: number;
  gradedAt?: Timestamp | null;
  gradedAtIso?: string;
  model?: string;
  aiUsed?: boolean;
  gradingNote?: string;
  durationSeconds?: number;
}

export interface SearchPerson extends UserProfile {}

export interface ProfileInput {
  displayName: string;
  handle: string;
  role: Role;
  bio: string;
}
