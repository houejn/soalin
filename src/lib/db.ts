import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { requireDb } from "./firebase";
import { createAvatarDataUrl } from "./avatar";
import type {
  Article,
  Attempt,
  Collection,
  ContentBlock,
  Exam,
  Group,
  GroupComment,
  GroupMember,
  GroupPost,
  Message,
  Post,
  ProfileInput,
  PublicQuestion,
  QuestionKey,
  ReviewItem,
  Subject,
  UserProfile,
} from "../types";
import {
  MAX_EXAM_QUESTIONS,
  MAX_SUBJECTS,
} from "../../shared/question-types.js";

export class HandleTakenError extends Error {
  constructor() {
    super("ID tersebut sudah dipakai. Coba tiga angka lain.");
    this.name = "HandleTakenError";
  }
}

export function normalizeHandle(value: string) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 6);
}

export function validateHandle(value: string): string {
  const handle = normalizeHandle(value);
  if (!/^[a-z]{3}[0-9]{3}$/.test(handle)) {
    return "ID harus tepat 3 huruf lalu 3 angka, contoh @abc123.";
  }
  return "";
}

/** ID lama (misalnya `bu-rani`) tetap bisa dicari dan dikirimi pesan,
 * tetapi pendaftaran baru wajib 3 huruf + 3 angka. */
export function normalizeLookupHandle(value: string) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 24);
}

export function validateLookupHandle(value: string): string {
  const handle = normalizeLookupHandle(value);
  if (!/^[a-z0-9][a-z0-9_-]{2,23}$/.test(handle)) {
    return "ID profil tidak valid.";
  }
  return "";
}

export function suggestedHandle(name: string, email: string) {
  const base = String(name || email.split("@")[0] || "siswa")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z]/g, "")
    .slice(0, 3)
    .padEnd(3, "a");
  return `${base}${Math.floor(100 + Math.random() * 900)}`;
}

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : fallback;
}

function asSubjects(value: unknown): Subject[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const raw = item as Record<string, unknown>;
      return {
        id: asString(raw.id),
        name: asString(raw.name),
        questionCount: asNumber(raw.questionCount, 0),
      };
    })
    .filter((item) => item.id && item.name);
}

function mapExam(id: string, data: DocumentData): Exam {
  const subjects = asSubjects(data.subjects);
  return {
    id,
    ownerUid: asString(data.ownerUid),
    ownerName: asString(data.ownerName, "Tanpa nama"),
    ownerHandle: asString(data.ownerHandle),
    title: asString(data.title, "Ujian tanpa judul"),
    titleLower: asString(data.titleLower),
    description: asString(data.description),
    mode:
      data.mode === "grouped" || subjects.length > 1
        ? "grouped"
        : "single",
    subjects,
    questionCount: asNumber(data.questionCount),
    maxScore: asNumber(data.maxScore),
    durationMinutes: asNumber(data.durationMinutes),
    visibility: data.visibility === "unlisted" ? "unlisted" : "public",
    featured: data.featured === true,
    bySoalin: data.bySoalin === true,
    bankType: data.bankType === "single" ? "single" : "playlist",
    typeCounts:
      data.typeCounts && typeof data.typeCounts === "object"
        ? data.typeCounts
        : {},
    nextOrder: asNumber(
      data.nextOrder,
      Math.max(1, asNumber(data.questionCount) + 1),
    ),
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

function mapProfile(uid: string, data: DocumentData): UserProfile {
  const stats =
    data.stats && typeof data.stats === "object" ? data.stats : {};
  return {
    uid,
    handle: asString(data.handle),
    handleLower: asString(data.handleLower || data.handle).toLowerCase(),
    displayName: asString(data.displayName, "Tanpa nama"),
    displayNameLower: asString(
      data.displayNameLower || data.displayName,
    ).toLowerCase(),
    bio: asString(data.bio),
    photoURL: asString(data.photoURL),
    isAdmin: data.isAdmin === true,
    stats: {
      attempts: asNumber(stats.attempts),
      totalScore: asNumber(stats.totalScore),
      totalMax: asNumber(stats.totalMax),
      lastPercentage:
        typeof stats.lastPercentage === "number"
          ? stats.lastPercentage
          : undefined,
      lastGradedAt: stats.lastGradedAt || null,
    },
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

function mapQuestion(id: string, data: DocumentData): PublicQuestion {
  return {
    id,
    order: asNumber(data.order),
    type: data.type,
    subjectId: asString(data.subjectId),
    subjectName: asString(data.subjectName),
    group: asString(data.group),
    prompt: asString(data.prompt),
    options: Array.isArray(data.options) ? data.options : undefined,
    left: Array.isArray(data.left) ? data.left : undefined,
    right: Array.isArray(data.right) ? data.right : undefined,
    points: asNumber(data.points, 1),
  };
}

function mapAttempt(id: string, data: DocumentData): Attempt {
  const status =
    data.status === "graded"
      ? "graded"
      : data.status === "grading"
        ? "grading"
        : "in_progress";
  return {
    id,
    studentUid: asString(data.studentUid),
    studentName: asString(data.studentName, "Murid"),
    studentHandle: asString(data.studentHandle),
    examId: asString(data.examId),
    examOwnerUid: asString(data.examOwnerUid),
    examOwnerName: asString(data.examOwnerName, "Pembuat ujian"),
    examOwnerHandle: asString(data.examOwnerHandle),
    examTitle: asString(data.examTitle, "Ujian"),
    subjects: asSubjects(data.subjects),
    questionCount: asNumber(data.questionCount),
    maxScore: asNumber(data.maxScore),
    durationMinutes: asNumber(data.durationMinutes),
    status,
    answers:
      data.answers && typeof data.answers === "object" ? data.answers : {},
    startedAt: data.startedAt || null,
    updatedAt: data.updatedAt || null,
    submittedAt: data.submittedAt || null,
    score: typeof data.score === "number" ? data.score : undefined,
    percentage:
      typeof data.percentage === "number" ? data.percentage : undefined,
    correctCount:
      typeof data.correctCount === "number" ? data.correctCount : undefined,
    partialCount:
      typeof data.partialCount === "number" ? data.partialCount : undefined,
    wrongCount:
      typeof data.wrongCount === "number" ? data.wrongCount : undefined,
    blankCount:
      typeof data.blankCount === "number" ? data.blankCount : undefined,
    subjectScores: Array.isArray(data.subjectScores)
      ? data.subjectScores
      : [],
    overallFeedback: asString(data.overallFeedback),
    review: Array.isArray(data.review) ? data.review : [],
    reviewCount:
      typeof data.reviewCount === "number" ? data.reviewCount : undefined,
    gradedAt: data.gradedAt || null,
    gradedAtIso: asString(data.gradedAtIso),
    model: asString(data.model),
    aiUsed: Boolean(data.aiUsed),
    gradingNote: asString(data.gradingNote),
    durationSeconds: asNumber(data.durationSeconds),
  };
}

function mapMessage(id: string, data: DocumentData): Message {
  return {
    id,
    senderUid: asString(data.senderUid),
    senderName: asString(data.senderName, "Pengguna"),
    senderHandle: asString(data.senderHandle),
    recipientUid: asString(data.recipientUid),
    recipientName: asString(data.recipientName, "Pengguna"),
    recipientHandle: asString(data.recipientHandle),
    subject: asString(data.subject, "(tanpa subjek)"),
    body: asString(data.body),
    replyToId: asString(data.replyToId),
    createdAt: data.createdAt || null,
    readAt: data.readAt || null,
  };
}

function mapPost(id: string, data: DocumentData): Post {
  return {
    id,
    authorUid: asString(data.authorUid),
    authorName: asString(data.authorName, "Pengguna"),
    authorHandle: asString(data.authorHandle),
    kind:
      data.kind === "buku" ||
      data.kind === "artikel" ||
      data.kind === "ringkasan"
        ? data.kind
        : "catatan",
    title: asString(data.title, "Tanpa judul"),
    excerpt: asString(data.excerpt),
    blocks: Array.isArray(data.blocks) ? data.blocks : [],
    published: data.published === true,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

function mapGroup(id: string, data: DocumentData): Group {
  return {
    id,
    name: asString(data.name, "Grup"),
    description: asString(data.description),
    photoURL: asString(data.photoURL),
    visibility: data.visibility === "private" ? "private" : "public",
    postPolicy: data.postPolicy === "members" ? "members" : "admin",
    ownerUid: asString(data.ownerUid),
    ownerName: asString(data.ownerName, "Pengguna"),
    ownerHandle: asString(data.ownerHandle),
    memberCount: Number(data.memberCount) || 0,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

function mapGroupMember(id: string, data: DocumentData): GroupMember {
  return {
    id,
    uid: asString(data.uid),
    name: asString(data.name, "Pengguna"),
    handle: asString(data.handle),
    photoURL: asString(data.photoURL),
    joinedAt: data.joinedAt || null,
  };
}

function mapGroupPost(id: string, data: DocumentData): GroupPost {
  return {
    id,
    groupId: asString(data.groupId),
    authorUid: asString(data.authorUid),
    authorName: asString(data.authorName, "Pengguna"),
    authorHandle: asString(data.authorHandle),
    body: asString(data.body),
    images: Array.isArray(data.images)
      ? data.images.filter((item): item is string => typeof item === "string")
      : [],
    createdAt: data.createdAt || null,
  };
}

function mapGroupComment(id: string, data: DocumentData): GroupComment {
  return {
    id,
    groupId: asString(data.groupId),
    postId: asString(data.postId),
    parentId: asString(data.parentId),
    authorUid: asString(data.authorUid),
    authorName: asString(data.authorName, "Pengguna"),
    authorHandle: asString(data.authorHandle),
    photoURL: asString(data.photoURL),
    body: asString(data.body),
    createdAt: data.createdAt || null,
  };
}

function mapCollection(id: string, data: DocumentData): Collection {
  return {
    id,
    title: asString(data.title, "Koleksi"),
    description: asString(data.description),
    examIds: Array.isArray(data.examIds)
      ? data.examIds.filter((item): item is string => typeof item === "string")
      : [],
    ownerUid: asString(data.ownerUid),
    ownerName: asString(data.ownerName, "Soalin"),
    ownerHandle: asString(data.ownerHandle),
    featured: data.featured === true,
    bySoalin: data.bySoalin === true,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

function mapArticle(id: string, data: DocumentData): Article {
  return {
    id,
    authorUid: asString(data.authorUid),
    authorName: asString(data.authorName, "Tim Soalin"),
    authorHandle: asString(data.authorHandle),
    kind: data.kind === "materi" ? "materi" : "artikel",
    category: asString(data.category),
    title: asString(data.title, "Tanpa judul"),
    excerpt: asString(data.excerpt),
    blocks: Array.isArray(data.blocks) ? data.blocks : [],
    published: data.published === true,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

function byNewest<T extends { createdAt?: Timestamp | null }>(items: T[]) {
  return [...items].sort((a, b) => {
    const aTime = a.createdAt?.toMillis?.() || 0;
    const bTime = b.createdAt?.toMillis?.() || 0;
    return bTime - aTime;
  });
}

/* ------------------------------------------------------------------ */
/* Profil                                                              */
/* ------------------------------------------------------------------ */

export async function createProfile(
  uid: string,
  input: ProfileInput,
  photoURL = "",
): Promise<UserProfile> {
  const database = requireDb();
  const handle = normalizeHandle(input.handle);
  const handleError = validateHandle(handle);
  if (handleError) throw new Error(handleError);
  const displayName = String(input.displayName || "").trim();
  if (displayName.length < 2 || displayName.length > 60) {
    throw new Error("Nama tampilan harus 2–60 karakter.");
  }
  if (input.bio.length > 280) {
    throw new Error("Bio maksimal 280 karakter.");
  }

  const handleRef = doc(database, "handles", handle);
  const userRef = doc(database, "users", uid);

  await runTransaction(database, async (transaction) => {
    const handleSnap = await transaction.get(handleRef);
    if (handleSnap.exists()) throw new HandleTakenError();
    transaction.set(userRef, {
      uid,
      handle,
      handleLower: handle,
      displayName,
      displayNameLower: displayName.toLowerCase(),
      bio: input.bio.trim(),
      photoURL: photoURL || createAvatarDataUrl(displayName),
      isAdmin: false,
      stats: { attempts: 0, totalScore: 0, totalMax: 0 },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    transaction.set(handleRef, {
      uid,
      handle,
      createdAt: serverTimestamp(),
    });
  });

  const snap = await getDoc(userRef);
  return mapProfile(uid, snap.data() || {});
}

export async function getProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(requireDb(), "users", uid));
  return snap.exists() ? mapProfile(uid, snap.data()) : null;
}

export async function getProfileByHandle(
  handleInput: string,
): Promise<UserProfile | null> {
  const database = requireDb();
  const handle = normalizeLookupHandle(handleInput);
  if (!handle) return null;
  const handleSnap = await getDoc(doc(database, "handles", handle));
  if (!handleSnap.exists()) return null;
  const uid = asString(handleSnap.data().uid);
  return uid ? getProfile(uid) : null;
}

export async function listUsers(max = 120): Promise<UserProfile[]> {
  const snap = await getDocs(
    query(collection(requireDb(), "users"), limit(max)),
  );
  return snap.docs.map((item) => mapProfile(item.id, item.data()));
}

export async function updateProfile(
  uid: string,
  patch: {
    displayName?: string;
    bio?: string;
    photoURL?: string;
  },
): Promise<void> {
  const data: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.displayName !== undefined) {
    const displayName = patch.displayName.trim();
    if (displayName.length < 2 || displayName.length > 60) {
      throw new Error("Nama tampilan harus 2–60 karakter.");
    }
    data.displayName = displayName;
    data.displayNameLower = displayName.toLowerCase();
  }
  if (patch.bio !== undefined) {
    const bio = patch.bio.trim();
    if (bio.length > 280) throw new Error("Bio maksimal 280 karakter.");
    data.bio = bio;
  }
  if (patch.photoURL !== undefined) data.photoURL = patch.photoURL;
  await updateDoc(doc(requireDb(), "users", uid), data);
}

/* ------------------------------------------------------------------ */
/* Pesan / DM                                                          */
/* ------------------------------------------------------------------ */

export async function sendMessage(
  sender: UserProfile,
  recipient: UserProfile,
  input: { subject: string; body: string; replyToId?: string },
): Promise<string> {
  if (sender.uid === recipient.uid) {
    throw new Error("Tidak bisa mengirim pesan ke diri sendiri.");
  }
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (subject.length < 1 || subject.length > 120) {
    throw new Error("Subjek harus 1–120 karakter.");
  }
  if (body.length < 1 || body.length > 5000) {
    throw new Error("Isi pesan harus 1–5.000 karakter.");
  }
  const ref = await addDoc(collection(requireDb(), "messages"), {
    senderUid: sender.uid,
    senderName: sender.displayName,
    senderHandle: sender.handle,
    recipientUid: recipient.uid,
    recipientName: recipient.displayName,
    recipientHandle: recipient.handle,
    subject,
    body,
    replyToId: input.replyToId || "",
    createdAt: serverTimestamp(),
    readAt: null,
  });
  return ref.id;
}

export async function listInbox(uid: string, max = 100): Promise<Message[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "messages"),
      where("recipientUid", "==", uid),
      limit(max),
    ),
  );
  return snap.docs
    .map((item) => mapMessage(item.id, item.data()))
    .sort((a, b) => {
      const aTime = a.createdAt?.toMillis?.() || 0;
      const bTime = b.createdAt?.toMillis?.() || 0;
      return bTime - aTime;
    });
}

export async function listSent(uid: string, max = 100): Promise<Message[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "messages"),
      where("senderUid", "==", uid),
      limit(max),
    ),
  );
  return snap.docs
    .map((item) => mapMessage(item.id, item.data()))
    .sort((a, b) => {
      const aTime = a.createdAt?.toMillis?.() || 0;
      const bTime = b.createdAt?.toMillis?.() || 0;
      return bTime - aTime;
    });
}

export async function getMessage(id: string): Promise<Message | null> {
  const snap = await getDoc(doc(requireDb(), "messages", id));
  return snap.exists() ? mapMessage(snap.id, snap.data()) : null;
}

export async function markMessageRead(id: string): Promise<void> {
  await updateDoc(doc(requireDb(), "messages", id), {
    readAt: serverTimestamp(),
  });
}

/* ------------------------------------------------------------------ */
/* Ujian                                                               */
/* ------------------------------------------------------------------ */

export async function createExam(
  profile: UserProfile,
  input: {
    title: string;
    description: string;
    durationMinutes: number;
    visibility: "public" | "unlisted";
  },
): Promise<string> {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 100) {
    throw new Error("Judul ujian harus 3–100 karakter.");
  }
  if (input.description.length > 500) {
    throw new Error("Deskripsi maksimal 500 karakter.");
  }
  const duration = Number(input.durationMinutes) || 0;
  if (duration < 0 || duration > 300) {
    throw new Error("Durasi harus 0–300 menit (0 = tanpa batas).");
  }

  // `subjects` retained as an internal legacy container. The UI no longer
  // exposes mapel; questions use an optional free-form `group`.
  const subjects: Subject[] = [
    {
      id: `s_${Date.now().toString(36)}_main`,
      name: "Soal",
      questionCount: 0,
    },
  ];

  const ref = await addDoc(collection(requireDb(), "exams"), {
    ownerUid: profile.uid,
    ownerName: profile.displayName,
    ownerHandle: profile.handle,
    title,
    titleLower: title.toLowerCase(),
    description: input.description.trim(),
    mode: "single",
    subjects,
    questionCount: 0,
    maxScore: 0,
    durationMinutes: duration,
    visibility: input.visibility,
    featured: false,
    bySoalin: profile.isAdmin,
    bankType: "playlist",
    typeCounts: {},
    nextOrder: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function listFeaturedExams(max = 60): Promise<Exam[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "exams"),
      where("featured", "==", true),
      limit(max),
    ),
  );
  return byNewest(snap.docs.map((item) => mapExam(item.id, item.data())));
}

export async function listAllExams(max = 100): Promise<Exam[]> {
  const snap = await getDocs(
    query(collection(requireDb(), "exams"), limit(max)),
  );
  return byNewest(snap.docs.map((item) => mapExam(item.id, item.data())));
}

export async function listCollections(max = 60): Promise<Collection[]> {
  const snap = await getDocs(
    query(collection(requireDb(), "collections"), limit(max)),
  );
  return byNewest(
    snap.docs.map((item) => mapCollection(item.id, item.data())),
  );
}

export async function getCollection(
  id: string,
): Promise<Collection | null> {
  const snap = await getDoc(doc(requireDb(), "collections", id));
  return snap.exists() ? mapCollection(snap.id, snap.data()) : null;
}

export async function getExamsByIds(ids: string[]): Promise<Exam[]> {
  const results = await Promise.all(ids.map((id) => getExam(id)));
  return results.filter((exam): exam is Exam => Boolean(exam));
}

export async function createCollection(
  profile: UserProfile,
  input: { title: string; description: string; examIds: string[] },
): Promise<string> {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 100) {
    throw new Error("Judul koleksi harus 3–100 karakter.");
  }
  if (input.examIds.length === 0) {
    throw new Error("Pilih minimal satu soal.");
  }
  const ref = await addDoc(collection(requireDb(), "collections"), {
    title,
    description: input.description.trim().slice(0, 300),
    examIds: input.examIds.slice(0, 30),
    ownerUid: profile.uid,
    ownerName: profile.displayName,
    ownerHandle: profile.handle,
    featured: false,
    bySoalin: profile.isAdmin,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function listFeaturedCollections(max = 60): Promise<Collection[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "collections"),
      where("featured", "==", true),
      limit(max),
    ),
  );
  return byNewest(
    snap.docs.map((item) => mapCollection(item.id, item.data())),
  );
}

export async function listOwnedCollections(
  ownerUid: string,
  max = 60,
): Promise<Collection[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "collections"),
      where("ownerUid", "==", ownerUid),
      limit(max),
    ),
  );
  return byNewest(
    snap.docs.map((item) => mapCollection(item.id, item.data())),
  );
}

export async function setCollectionFeatured(
  collectionId: string,
  featured: boolean,
): Promise<void> {
  await updateDoc(doc(requireDb(), "collections", collectionId), {
    featured,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCollection(id: string): Promise<void> {
  await deleteDoc(doc(requireDb(), "collections", id));
}

export async function setExamFeatured(
  examId: string,
  featured: boolean,
): Promise<void> {
  await updateDoc(doc(requireDb(), "exams", examId), {
    featured,
    updatedAt: serverTimestamp(),
  });
}

export async function getExam(examId: string): Promise<Exam | null> {
  const snap = await getDoc(doc(requireDb(), "exams", examId));
  return snap.exists() ? mapExam(snap.id, snap.data()) : null;
}

export async function listPublicExams(max = 100): Promise<Exam[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "exams"),
      where("visibility", "==", "public"),
      limit(max),
    ),
  );
  return byNewest(snap.docs.map((item) => mapExam(item.id, item.data())));
}

export async function listOwnedExams(
  ownerUid: string,
  max = 100,
): Promise<Exam[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "exams"),
      where("ownerUid", "==", ownerUid),
      limit(max),
    ),
  );
  return byNewest(snap.docs.map((item) => mapExam(item.id, item.data())));
}

export async function listQuestions(examId: string): Promise<PublicQuestion[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "exams", examId, "questions"),
      orderBy("order"),
    ),
  );
  return snap.docs.map((item) => mapQuestion(item.id, item.data()));
}

export async function addQuestionsToExam(
  examId: string,
  ownerUid: string,
  questions: Array<Omit<PublicQuestion, "id">>,
  keys: Array<Omit<QuestionKey, "type"> & { type?: string }>,
): Promise<number> {
  if (questions.length === 0) return 0;
  if (questions.length > MAX_EXAM_QUESTIONS) {
    throw new Error("Terlalu banyak soal dalam satu kali simpan.");
  }
  const database = requireDb();
  const examRef = doc(database, "exams", examId);
  const questionRefs = questions.map(() =>
    doc(collection(database, "exams", examId, "questions")),
  );

  await runTransaction(database, async (transaction) => {
    const examSnap = await transaction.get(examRef);
    if (!examSnap.exists) throw new Error("Ujian tidak ditemukan.");
    const exam = mapExam(examId, examSnap.data()!);
    if (exam.ownerUid !== ownerUid) {
      throw new Error("Hanya pembuat ujian yang dapat menambah soal.");
    }
    if (exam.questionCount + questions.length > MAX_EXAM_QUESTIONS) {
      throw new Error(
        `Satu ujian maksimal ${MAX_EXAM_QUESTIONS} soal. Saat ini ${exam.questionCount} soal.`,
      );
    }
    const startOrder = exam.nextOrder || exam.questionCount + 1;
    const subjects = exam.subjects.map((subject) => ({ ...subject }));
    const typeCounts: Record<string, number> = {
      ...(exam.typeCounts as Record<string, number>),
    };
    let maxScore = exam.maxScore;

    questions.forEach((question, index) => {
      const questionRef = questionRefs[index];
      const keyRef = doc(database, "exams", examId, "keys", questionRef.id);
      transaction.set(questionRef, {
        ...question,
        order: startOrder + index,
        examId,
        createdAt: serverTimestamp(),
      });
      transaction.set(keyRef, {
        ...keys[index],
        type: question.type,
        questionId: questionRef.id,
        examId,
        createdAt: serverTimestamp(),
      });
      const subject = subjects.find((item) => item.id === question.subjectId);
      if (subject) subject.questionCount += 1;
      typeCounts[question.type] = (typeCounts[question.type] || 0) + 1;
      maxScore += question.points;
    });

    transaction.update(examRef, {
      subjects,
      typeCounts,
      maxScore,
      nextOrder: startOrder + questions.length,
      questionCount: exam.questionCount + questions.length,
      updatedAt: serverTimestamp(),
    });
  });

  return questions.length;
}

export async function deleteQuestion(
  examId: string,
  ownerUid: string,
  question: PublicQuestion,
): Promise<void> {
  const database = requireDb();
  const examRef = doc(database, "exams", examId);
  const questionRef = doc(database, "exams", examId, "questions", question.id);
  const keyRef = doc(database, "exams", examId, "keys", question.id);

  await runTransaction(database, async (transaction) => {
    const examSnap = await transaction.get(examRef);
    if (!examSnap.exists) throw new Error("Ujian tidak ditemukan.");
    const exam = mapExam(examId, examSnap.data()!);
    if (exam.ownerUid !== ownerUid) {
      throw new Error("Hanya pembuat ujian yang dapat menghapus soal.");
    }
    const subjects = exam.subjects.map((subject) =>
      subject.id === question.subjectId
        ? { ...subject, questionCount: Math.max(0, subject.questionCount - 1) }
        : subject,
    );
    const typeCounts: Record<string, number> = {
      ...(exam.typeCounts as Record<string, number>),
    };
    typeCounts[question.type] = Math.max(
      0,
      (typeCounts[question.type] || 0) - 1,
    );
    transaction.delete(questionRef);
    transaction.delete(keyRef);
    transaction.update(examRef, {
      subjects,
      typeCounts,
      questionCount: Math.max(0, exam.questionCount - 1),
      maxScore: Math.max(0, exam.maxScore - question.points),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function updateExamSettings(
  examId: string,
  ownerUid: string,
  input: {
    title: string;
    description: string;
    durationMinutes: number;
    visibility: "public" | "unlisted";
  },
): Promise<void> {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 100) {
    throw new Error("Judul ujian harus 3–100 karakter.");
  }
  if (input.description.length > 500) {
    throw new Error("Deskripsi maksimal 500 karakter.");
  }
  const duration = Number(input.durationMinutes) || 0;
  if (duration < 0 || duration > 300) {
    throw new Error("Durasi harus 0–300 menit (0 = tanpa batas).");
  }
  const snap = await getDoc(doc(requireDb(), "exams", examId));
  if (!snap.exists) throw new Error("Ujian tidak ditemukan.");
  if (snap.data()!.ownerUid !== ownerUid) {
    throw new Error("Hanya pembuat ujian yang dapat mengubah pengaturan.");
  }
  await updateDoc(doc(requireDb(), "exams", examId), {
    title,
    titleLower: title.toLowerCase(),
    description: input.description.trim(),
    durationMinutes: duration,
    visibility: input.visibility,
    updatedAt: serverTimestamp(),
  });
}

export async function addSubject(
  examId: string,
  ownerUid: string,
  nameInput: string,
): Promise<void> {
  const name = nameInput.replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 60) {
    throw new Error("Nama mapel harus 2–60 karakter.");
  }
  const database = requireDb();
  const examRef = doc(database, "exams", examId);
  await runTransaction(database, async (transaction) => {
    const snap = await transaction.get(examRef);
    if (!snap.exists) throw new Error("Ujian tidak ditemukan.");
    const exam = mapExam(examId, snap.data()!);
    if (exam.ownerUid !== ownerUid) {
      throw new Error("Hanya pembuat ujian yang dapat menambah mapel.");
    }
    if (exam.subjects.length >= MAX_SUBJECTS) {
      throw new Error(`Maksimal ${MAX_SUBJECTS} mapel per ujian.`);
    }
    if (exam.subjects.some((subject) => subject.name.toLowerCase() === name.toLowerCase())) {
      throw new Error("Mapel dengan nama tersebut sudah ada.");
    }
    transaction.update(examRef, {
      mode: "grouped",
      subjects: [
        ...exam.subjects,
        {
          id: `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          name,
          questionCount: 0,
        },
      ],
      updatedAt: serverTimestamp(),
    });
  });
}

export async function removeSubject(
  examId: string,
  ownerUid: string,
  subjectId: string,
): Promise<void> {
  const database = requireDb();
  const examRef = doc(database, "exams", examId);
  await runTransaction(database, async (transaction) => {
    const snap = await transaction.get(examRef);
    if (!snap.exists) throw new Error("Ujian tidak ditemukan.");
    const exam = mapExam(examId, snap.data()!);
    if (exam.ownerUid !== ownerUid) {
      throw new Error("Hanya pembuat ujian yang dapat menghapus mapel.");
    }
    if (exam.subjects.length <= 1) {
      throw new Error("Ujian harus memiliki minimal satu mapel.");
    }
    const target = exam.subjects.find((subject) => subject.id === subjectId);
    if (!target) throw new Error("Mapel tidak ditemukan.");
    if (target.questionCount > 0) {
      throw new Error("Mapel masih memiliki soal. Hapus soalnya terlebih dahulu.");
    }
    const subjects = exam.subjects.filter(
      (subject) => subject.id !== subjectId,
    );
    transaction.update(examRef, {
      subjects,
      mode: subjects.length > 1 ? "grouped" : "single",
      updatedAt: serverTimestamp(),
    });
  });
}

export async function deleteExam(
  examId: string,
  ownerUid: string,
): Promise<void> {
  const database = requireDb();
  const examRef = doc(database, "exams", examId);
  const snap = await getDoc(examRef);
  if (!snap.exists) return;
  if (snap.data()!.ownerUid !== ownerUid) {
    throw new Error("Hanya pembuat ujian yang dapat menghapus ujian.");
  }

  const [questionSnap, keySnap] = await Promise.all([
    getDocs(collection(database, "exams", examId, "questions")),
    getDocs(collection(database, "exams", examId, "keys")),
  ]);
  const refs = [
    ...questionSnap.docs.map((item) => item.ref),
    ...keySnap.docs.map((item) => item.ref),
    examRef,
  ];

  for (let index = 0; index < refs.length; index += 400) {
    const batch = writeBatch(database);
    refs.slice(index, index + 400).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

/* ------------------------------------------------------------------ */
/* Attempt                                                             */
/* ------------------------------------------------------------------ */

export async function startAttempt(
  exam: Exam,
  profile: UserProfile,
): Promise<string> {
  if (exam.questionCount < 1) {
    throw new Error("Ujian ini belum memiliki soal.");
  }
  const ref = await addDoc(collection(requireDb(), "attempts"), {
    studentUid: profile.uid,
    studentName: profile.displayName,
    studentHandle: profile.handle,
    examId: exam.id,
    examOwnerUid: exam.ownerUid,
    examOwnerName: exam.ownerName,
    examOwnerHandle: exam.ownerHandle,
    examTitle: exam.title,
    subjects: exam.subjects,
    questionCount: exam.questionCount,
    maxScore: exam.maxScore,
    durationMinutes: exam.durationMinutes,
    status: "in_progress",
    answers: {},
    startedAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  return ref.id;
}

export async function getAttempt(attemptId: string): Promise<Attempt | null> {
  const snap = await getDoc(doc(requireDb(), "attempts", attemptId));
  return snap.exists() ? mapAttempt(snap.id, snap.data()) : null;
}

export async function saveAttemptAnswers(
  attemptId: string,
  answers: Record<string, unknown>,
): Promise<void> {
  await updateDoc(doc(requireDb(), "attempts", attemptId), {
    answers,
    updatedAt: Timestamp.now(),
  });
}

export async function listStudentAttempts(
  studentUid: string,
  max = 100,
): Promise<Attempt[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "attempts"),
      where("studentUid", "==", studentUid),
      limit(max),
    ),
  );
  return snap.docs
    .map((item) => mapAttempt(item.id, item.data()))
    .sort((a, b) => {
      const aTime = a.startedAt?.toMillis?.() || 0;
      const bTime = b.startedAt?.toMillis?.() || 0;
      return bTime - aTime;
    });
}

export async function listExaminerAttempts(
  examOwnerUid: string,
  max = 100,
): Promise<Attempt[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "attempts"),
      where("examOwnerUid", "==", examOwnerUid),
      limit(max),
    ),
  );
  return snap.docs
    .map((item) => mapAttempt(item.id, item.data()))
    .sort((a, b) => {
      const aTime = a.startedAt?.toMillis?.() || 0;
      const bTime = b.startedAt?.toMillis?.() || 0;
      return bTime - aTime;
    });
}

export async function listAttemptReview(
  attemptId: string,
): Promise<ReviewItem[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "attempts", attemptId, "review"),
      orderBy("order"),
    ),
  );
  return snap.docs.map((item) => item.data() as ReviewItem);
}

/* ------------------------------------------------------------------ */
/* Grup                                                               */
/* ------------------------------------------------------------------ */

export async function listGroups(max = 80): Promise<Group[]> {
  const snap = await getDocs(
    query(collection(requireDb(), "groups"), limit(max)),
  );
  return byNewest(snap.docs.map((item) => mapGroup(item.id, item.data())));
}

export async function getGroup(groupId: string): Promise<Group | null> {
  const snap = await getDoc(doc(requireDb(), "groups", groupId));
  return snap.exists() ? mapGroup(snap.id, snap.data()) : null;
}

export async function createGroup(
  profile: UserProfile,
  input: {
    name: string;
    description: string;
    photoURL: string;
    visibility: "public" | "private";
    postPolicy: "admin" | "members";
  },
): Promise<string> {
  const name = input.name.trim();
  if (name.length < 3 || name.length > 80) {
    throw new Error("Nama grup harus 3–80 karakter.");
  }
  const ref = await addDoc(collection(requireDb(), "groups"), {
    name,
    description: input.description.trim().slice(0, 300),
    photoURL: input.photoURL,
    visibility: input.visibility,
    postPolicy: input.postPolicy,
    ownerUid: profile.uid,
    ownerName: profile.displayName,
    ownerHandle: profile.handle,
    memberCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(
    doc(requireDb(), "groups", ref.id, "members", profile.uid),
    {
      uid: profile.uid,
      name: profile.displayName,
      handle: profile.handle,
      photoURL: profile.photoURL || "",
      joinedAt: serverTimestamp(),
    },
    { merge: true },
  );
  return ref.id;
}

export async function updateGroupSettings(
  group: Group,
  input: {
    name: string;
    description: string;
    photoURL: string;
    visibility: "public" | "private";
    postPolicy: "admin" | "members";
  },
): Promise<void> {
  await updateDoc(doc(requireDb(), "groups", group.id), {
    name: input.name.trim().slice(0, 80),
    description: input.description.trim().slice(0, 300),
    photoURL: input.photoURL,
    visibility: input.visibility,
    postPolicy: input.postPolicy,
    updatedAt: serverTimestamp(),
  });
}

export async function listGroupMembers(
  groupId: string,
  max = 100,
): Promise<GroupMember[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "groups", groupId, "members"),
      limit(max),
    ),
  );
  return snap.docs
    .map((item) => mapGroupMember(item.id, item.data()))
    .sort(
      (a, b) =>
        (a.joinedAt?.toMillis?.() || 0) -
        (b.joinedAt?.toMillis?.() || 0),
    );
}

export async function isGroupMember(
  groupId: string,
  uid: string,
): Promise<boolean> {
  const snap = await getDoc(
    doc(requireDb(), "groups", groupId, "members", uid),
  );
  return snap.exists();
}

export async function joinGroup(
  profile: UserProfile,
  group: Group,
): Promise<void> {
  const memberRef = doc(
    requireDb(),
    "groups",
    group.id,
    "members",
    profile.uid,
  );
  const current = await getDoc(memberRef);
  if (current.exists()) return;
  await setDoc(memberRef, {
    uid: profile.uid,
    name: profile.displayName,
    handle: profile.handle,
    photoURL: profile.photoURL || "",
    joinedAt: serverTimestamp(),
  });
  await updateDoc(doc(requireDb(), "groups", group.id), {
    memberCount: increment(1),
    updatedAt: serverTimestamp(),
  });
}

export async function listGroupPosts(
  groupId: string,
  max = 50,
): Promise<GroupPost[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "groups", groupId, "posts"),
      limit(max),
    ),
  );
  return byNewest(snap.docs.map((item) => mapGroupPost(item.id, item.data())));
}

export async function createGroupPost(
  profile: UserProfile,
  groupId: string,
  bodyInput: string,
  images: string[] = [],
): Promise<void> {
  const body = bodyInput.trim();
  if (!body && images.length === 0) {
    throw new Error("Tulis isi postingan atau pilih gambar.");
  }
  await addDoc(collection(requireDb(), "groups", groupId, "posts"), {
    groupId,
    authorUid: profile.uid,
    authorName: profile.displayName,
    authorHandle: profile.handle,
    body: body.slice(0, 5000),
    images: images.slice(0, 9),
    createdAt: serverTimestamp(),
  });
}

export async function listGroupComments(
  groupId: string,
  postId: string,
  max = 200,
): Promise<GroupComment[]> {
  const snap = await getDocs(
    query(
      collection(
        requireDb(),
        "groups",
        groupId,
        "posts",
        postId,
        "comments",
      ),
      limit(max),
    ),
  );
  return snap.docs
    .map((item) => mapGroupComment(item.id, item.data()))
    .sort(
      (a, b) =>
        (a.createdAt?.toMillis?.() || 0) -
        (b.createdAt?.toMillis?.() || 0),
    );
}

export async function createGroupComment(
  profile: UserProfile,
  groupId: string,
  postId: string,
  bodyInput: string,
  parentId = "",
): Promise<void> {
  const body = bodyInput.trim();
  if (!body) throw new Error("Tulis komentar.");
  await addDoc(
    collection(
      requireDb(),
      "groups",
      groupId,
      "posts",
      postId,
      "comments",
    ),
    {
      groupId,
      postId,
      parentId,
      authorUid: profile.uid,
      authorName: profile.displayName,
      authorHandle: profile.handle,
      photoURL: profile.photoURL || "",
      body: body.slice(0, 2000),
      createdAt: serverTimestamp(),
    },
  );
}

/* ------------------------------------------------------------------ */
/* Catatan pengguna                                                    */
/* ------------------------------------------------------------------ */

export async function createPost(
  profile: UserProfile,
  input: {
    kind: Post["kind"];
    title: string;
    excerpt: string;
    blocks: ContentBlock[];
    published: boolean;
  },
): Promise<string> {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 140) {
    throw new Error("Judul harus 3–140 karakter.");
  }
  if (!input.blocks.length) {
    throw new Error("Tambahkan minimal satu blok konten.");
  }
  const ref = await addDoc(collection(requireDb(), "posts"), {
    authorUid: profile.uid,
    authorName: profile.displayName,
    authorHandle: profile.handle,
    kind: input.kind,
    title,
    excerpt: input.excerpt.trim().slice(0, 300),
    blocks: input.blocks,
    published: input.published,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updatePost(
  post: Post,
  input: {
    title: string;
    excerpt: string;
    blocks: ContentBlock[];
    published: boolean;
  },
): Promise<void> {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 140) {
    throw new Error("Judul harus 3–140 karakter.");
  }
  if (!input.blocks.length) {
    throw new Error("Tambahkan minimal satu blok konten.");
  }
  await updateDoc(doc(requireDb(), "posts", post.id), {
    title,
    excerpt: input.excerpt.trim().slice(0, 300),
    blocks: input.blocks,
    published: input.published,
    updatedAt: serverTimestamp(),
  });
}

export async function deletePost(postId: string): Promise<void> {
  await deleteDoc(doc(requireDb(), "posts", postId));
}

export async function getPost(postId: string): Promise<Post | null> {
  const snap = await getDoc(doc(requireDb(), "posts", postId));
  return snap.exists() ? mapPost(snap.id, snap.data()) : null;
}

export async function listUserPosts(
  authorUid: string,
  max = 60,
): Promise<Post[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "posts"),
      where("authorUid", "==", authorUid),
      limit(max),
    ),
  );
  return byNewest(snap.docs.map((item) => mapPost(item.id, item.data())));
}

export async function listUserPublicPosts(
  authorUid: string,
  max = 100,
): Promise<Post[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "posts"),
      where("published", "==", true),
      limit(max),
    ),
  );
  return byNewest(
    snap.docs
      .map((item) => mapPost(item.id, item.data()))
      .filter((post) => post.authorUid === authorUid),
  );
}

/* ------------------------------------------------------------------ */
/* Artikel CMS (admin)                                                 */
/* ------------------------------------------------------------------ */

export async function createArticle(
  profile: UserProfile,
  input: {
    kind?: "artikel" | "materi";
    category?: string;
    title: string;
    excerpt: string;
    blocks: ContentBlock[];
    published: boolean;
  },
): Promise<string> {
  if (!profile.isAdmin) throw new Error("Hanya admin yang dapat menulis artikel.");
  const title = input.title.trim();
  if (title.length < 3 || title.length > 140) {
    throw new Error("Judul artikel harus 3–140 karakter.");
  }
  if (!input.blocks.length) {
    throw new Error("Tambahkan minimal satu blok konten.");
  }
  const ref = await addDoc(collection(requireDb(), "articles"), {
    authorUid: profile.uid,
    authorName: profile.displayName,
    authorHandle: profile.handle,
    kind: input.kind === "materi" ? "materi" : "artikel",
    category: (input.category || "").trim().slice(0, 60),
    title,
    excerpt: input.excerpt.trim().slice(0, 300),
    blocks: input.blocks,
    published: input.published,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateArticle(
  article: Article,
  input: {
    kind?: "artikel" | "materi";
    category?: string;
    title: string;
    excerpt: string;
    blocks: ContentBlock[];
    published: boolean;
  },
): Promise<void> {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 140) {
    throw new Error("Judul artikel harus 3–140 karakter.");
  }
  await updateDoc(doc(requireDb(), "articles", article.id), {
    kind: input.kind === "materi" ? "materi" : "artikel",
    category: (input.category || "").trim().slice(0, 60),
    title,
    excerpt: input.excerpt.trim().slice(0, 300),
    blocks: input.blocks,
    published: input.published,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteArticle(articleId: string): Promise<void> {
  await deleteDoc(doc(requireDb(), "articles", articleId));
}

export async function getArticle(articleId: string): Promise<Article | null> {
  const snap = await getDoc(doc(requireDb(), "articles", articleId));
  return snap.exists() ? mapArticle(snap.id, snap.data()) : null;
}

export async function listPublishedArticles(max = 30): Promise<Article[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "articles"),
      where("published", "==", true),
      limit(Math.max(max * 4, 80)),
    ),
  );
  return byNewest(
    snap.docs
      .map((item) => mapArticle(item.id, item.data()))
      .filter((article) => article.kind === "artikel"),
  ).slice(0, max);
}

export async function listPublishedMaterials(max = 60): Promise<Article[]> {
  const snap = await getDocs(
    query(
      collection(requireDb(), "articles"),
      where("published", "==", true),
      limit(max),
    ),
  );
  return byNewest(
    snap.docs
      .map((item) => mapArticle(item.id, item.data()))
      .filter((article) => article.kind === "materi"),
  );
}

export async function listAllArticles(max = 100): Promise<Article[]> {
  const snap = await getDocs(
    query(collection(requireDb(), "articles"), limit(max)),
  );
  return byNewest(snap.docs.map((item) => mapArticle(item.id, item.data())));
}

