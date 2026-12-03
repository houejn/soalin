import type { Timestamp } from "firebase/firestore";

export type QuestionType =
  | "multiple_choice"
  | "multiple_choice_complex"
  | "matching"
  | "true_false"
  | "short_answer"
  | "essay";

export type ExamMode = "single" | "grouped";
export type ExamBankType = "single" | "playlist";

export interface Subject {
  id: string;
  name: string;
  questionCount: number;
}

export interface Collection {
  id: string;
  title: string;
  description: string;
  examIds: string[];
  ownerUid: string;
  ownerName: string;
  ownerHandle: string;
  featured: boolean;
  bySoalin: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Exam {
  id: string;
  ownerUid: string;
  ownerName: string;
  ownerHandle: string;
  title: string;
  titleLower: string;
  description: string;
  mode: ExamMode;
  subjects: Subject[];
  questionCount: number;
  maxScore: number;
  durationMinutes: number;
  visibility: "public" | "unlisted";
  featured: boolean;
  bySoalin: boolean;
  bankType: ExamBankType;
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
  group: string;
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
  bio: string;
  photoURL: string;
  isAdmin: boolean;
  stats: UserStats;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type AttemptStatus = "in_progress" | "grading" | "graded";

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

export interface ProfileInput {
  displayName: string;
  handle: string;
  bio: string;
}

export interface Message {
  id: string;
  senderUid: string;
  senderName: string;
  senderHandle: string;
  recipientUid: string;
  recipientName: string;
  recipientHandle: string;
  subject: string;
  body: string;
  replyToId?: string;
  createdAt: Timestamp | null;
  readAt: Timestamp | null;
}

export type PostKind = "catatan" | "ringkasan" | "buku" | "artikel";

export type ContentBlockType =
  | "heading"
  | "text"
  | "image"
  | "table"
  | "youtube"
  | "pdf";

export interface ContentBlock {
  id: string;
  type: ContentBlockType;
  text?: string;
  level?: 2 | 3;
  src?: string;
  alt?: string;
  caption?: string;
  headers?: string[];
  /** Setiap baris disimpan sebagai teks dengan pemisah "|" agar Firestore
   * tidak menerima nested array. */
  rows?: string[];
  url?: string;
  title?: string;
}

export interface Post {
  id: string;
  authorUid: string;
  authorName: string;
  authorHandle: string;
  kind: PostKind;
  title: string;
  excerpt: string;
  blocks: ContentBlock[];
  published: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type GroupVisibility = "public" | "private";
export type GroupPostPolicy = "admin" | "members";

export interface Group {
  id: string;
  name: string;
  description: string;
  photoURL: string;
  visibility: GroupVisibility;
  postPolicy: GroupPostPolicy;
  ownerUid: string;
  ownerName: string;
  ownerHandle: string;
  memberCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface GroupMember {
  id: string;
  uid: string;
  name: string;
  handle: string;
  photoURL: string;
  joinedAt: Timestamp | null;
}

export interface GroupPost {
  id: string;
  groupId: string;
  authorUid: string;
  authorName: string;
  authorHandle: string;
  body: string;
  images: string[];
  createdAt: Timestamp | null;
}

export interface GroupComment {
  id: string;
  groupId: string;
  postId: string;
  parentId: string;
  authorUid: string;
  authorName: string;
  authorHandle: string;
  photoURL: string;
  body: string;
  createdAt: Timestamp | null;
}

export type ArticleKind = "artikel" | "materi";

export interface Article {
  id: string;
  authorUid: string;
  authorName: string;
  authorHandle: string;
  kind: ArticleKind;
  category: string;
  title: string;
  excerpt: string;
  blocks: ContentBlock[];
  published: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}
