import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { requireDb } from "./firebase";
import type {
  Attempt,
  Exam,
  ProfileInput,
  PublicQuestion,
  QuestionKey,
  ReviewItem,
  Role,
  Subject,
  UserProfile,
} from "../types";
import {
  MAX_EXAM_QUESTIONS,
  MAX_SUBJECTS,
} from "../../shared/question-types.js";

export class HandleTakenError extends Error {
  constructor() {
    super("ID/username tersebut sudah dipakai. Pilih yang lain.");
    this.name = "HandleTakenError";
  }
}

const RESERVED_HANDLES = new Set([
  "admin",
  "api",
  "cari",
  "masuk",
  "daftar",
  "keluar",
  "pengaturan",
  "profil",
  "soalin",
  "ujian",
  "hasil",
  "u",
]);

export function normalizeHandle(value: string) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
}

export function validateHandle(value: string): string {
  const handle = normalizeHandle(value);
  if (!/^[a-z0-9][a-z0-9_-]{2,23}$/.test(handle)) {
    return "ID harus 3–24 karakter, diawali huruf/angka, dan hanya berisi huruf kecil, angka, tanda hubung, atau garis bawah.";
  }
  if (RESERVED_HANDLES.has(handle)) {
    return "ID tersebut dipakai sistem. Pilih ID lain.";
  }
  return "";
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
  return {
    id,
    ownerUid: asString(data.ownerUid),
    ownerName: asString(data.ownerName, "Tanpa nama"),
    ownerHandle: asString(data.ownerHandle),
    title: asString(data.title, "Ujian tanpa judul"),
    titleLower: asString(data.titleLower),
    description: asString(data.description),
    subjects: asSubjects(data.subjects),
    questionCount: asNumber(data.questionCount),
    maxScore: asNumber(data.maxScore),
    durationMinutes: asNumber(data.durationMinutes),
    visibility: data.visibility === "unlisted" ? "unlisted" : "public",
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
    role: data.role === "examiner" ? "examiner" : "student",
    bio: asString(data.bio),
    photoURL: asString(data.photoURL),
    friends: Array.isArray(data.friends)
      ? data.friends.filter((item): item is string => typeof item === "string")
      : [],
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
    prompt: asString(data.prompt),
    options: Array.isArray(data.options) ? data.options : undefined,
    left: Array.isArray(data.left) ? data.left : undefined,
    right: Array.isArray(data.right) ? data.right : undefined,
    points: asNumber(data.points, 1),
  };
}

function mapAttempt(id: string, data: DocumentData): Attempt {
  return {
    id,
    studentUid: asString(data.studentUid),
    studentName: asString(data.studentName, "Murid"),
    studentHandle: asString(data.studentHandle),
    examId: asString(data.examId),
    examOwnerUid: asString(data.examOwnerUid),
    examOwnerName: asString(data.examOwnerName, "Examiner"),
    examOwnerHandle: asString(data.examOwnerHandle),
    examTitle: asString(data.examTitle, "Ujian"),
    subjects: asSubjects(data.subjects),
    questionCount: asNumber(data.questionCount),
    maxScore: asNumber(data.maxScore),
    durationMinutes: asNumber(data.durationMinutes),
    status: data.status === "graded" ? "graded" : "in_progress",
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

function byNewest<T extends { createdAt?: Timestamp | null }>(items: T[]) {
  return [...items].sort((a, b) => {
    const aTime = a.createdAt?.toMillis?.() || 0;
    const bTime = b.createdAt?.toMillis?.() || 0;
    return bTime - aTime;
  });
}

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
      role: input.role as Role,
      bio: input.bio.trim(),
      photoURL,
      friends: [],
      stats: {
        attempts: 0,
        totalScore: 0,
        totalMax: 0,
      },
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
  const handle = normalizeHandle(handleInput);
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
    role?: Role;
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
  if (patch.role !== undefined) {
    if (!["examiner", "student"].includes(patch.role)) {
      throw new Error("Peran tidak valid.");
    }
    data.role = patch.role;
  }
  if (patch.photoURL !== undefined) data.photoURL = patch.photoURL;
  await updateDoc(doc(requireDb(), "users", uid), data);
}

export async function toggleFriend(
  uid: string,
  targetUid: string,
  add: boolean,
): Promise<void> {
  if (uid === targetUid) throw new Error("Tidak bisa menambahkan diri sendiri.");
  await updateDoc(doc(requireDb(), "users", uid), {
    friends: add ? arrayUnion(targetUid) : arrayRemove(targetUid),
    updatedAt: serverTimestamp(),
  });
}

export async function getFriends(
  profile: UserProfile,
  max = 12,
): Promise<UserProfile[]> {
  const ids = profile.friends.filter(Boolean).slice(0, max);
  if (ids.length === 0) return [];
  const results = await Promise.all(ids.map((uid) => getProfile(uid)));
  return results.filter((item): item is UserProfile => Boolean(item));
}

function makeSubjectId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `s_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `s_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function normalizeSubjectName(value: string) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

export async function createExam(
  profile: UserProfile,
  input: {
    title: string;
    description: string;
    subjectNames: string[];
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
  const seen = new Set<string>();
  const subjectNames = input.subjectNames
    .map(normalizeSubjectName)
    .filter((name) => {
      const key = name.toLowerCase();
      if (!name || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  if (subjectNames.length < 1 || subjectNames.length > MAX_SUBJECTS) {
    throw new Error(`Isi 1–${MAX_SUBJECTS} mata pelajaran.`);
  }
  if (subjectNames.some((name) => name.length < 2 || name.length > 60)) {
    throw new Error("Nama mapel harus 2–60 karakter.");
  }
  const duration = Number(input.durationMinutes) || 0;
  if (duration < 0 || duration > 300) {
    throw new Error("Durasi harus 0–300 menit (0 = tanpa batas).");
  }

  const subjects: Subject[] = subjectNames.map((name) => ({
    id: makeSubjectId(),
    name,
    questionCount: 0,
  }));

  const ref = await addDoc(collection(requireDb(), "exams"), {
    ownerUid: profile.uid,
    ownerName: profile.displayName,
    ownerHandle: profile.handle,
    title,
    titleLower: title.toLowerCase(),
    description: input.description.trim(),
    subjects,
    questionCount: 0,
    maxScore: 0,
    durationMinutes: duration,
    visibility: input.visibility,
    typeCounts: {},
    nextOrder: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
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
  return byNewest(
    snap.docs.map((item) => mapExam(item.id, item.data())),
  );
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
  return byNewest(
    snap.docs.map((item) => mapExam(item.id, item.data())),
  );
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
    if (!examSnap.exists()) throw new Error("Ujian tidak ditemukan.");
    const exam = mapExam(examId, examSnap.data());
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
      const keyRef = doc(
        database,
        "exams",
        examId,
        "keys",
        questionRef.id,
      );
      const recorded = {
        ...question,
        order: startOrder + index,
        examId,
        createdAt: serverTimestamp(),
      };
      transaction.set(questionRef, recorded);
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
    if (!examSnap.exists()) throw new Error("Ujian tidak ditemukan.");
    const exam = mapExam(examId, examSnap.data());
    if (exam.ownerUid !== ownerUid) {
      throw new Error("Hanya pembuat ujian yang dapat menghapus soal.");
    }
    const subjects = exam.subjects.map((subject) =>
      subject.id === question.subjectId
        ? {
            ...subject,
            questionCount: Math.max(0, subject.questionCount - 1),
          }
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
  if (!snap.exists()) throw new Error("Ujian tidak ditemukan.");
  if (snap.data().ownerUid !== ownerUid) {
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
  const name = normalizeSubjectName(nameInput);
  if (name.length < 2 || name.length > 60) {
    throw new Error("Nama mapel harus 2–60 karakter.");
  }
  const database = requireDb();
  const examRef = doc(database, "exams", examId);
  await runTransaction(database, async (transaction) => {
    const snap = await transaction.get(examRef);
    if (!snap.exists()) throw new Error("Ujian tidak ditemukan.");
    const exam = mapExam(examId, snap.data());
    if (exam.ownerUid !== ownerUid) {
      throw new Error("Hanya pembuat ujian yang dapat menambah mapel.");
    }
    if (exam.subjects.length >= MAX_SUBJECTS) {
      throw new Error(`Maksimal ${MAX_SUBJECTS} mapel per ujian.`);
    }
    if (
      exam.subjects.some(
        (subject) => subject.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      throw new Error("Mapel dengan nama tersebut sudah ada.");
    }
    transaction.update(examRef, {
      subjects: [...exam.subjects, { id: makeSubjectId(), name, questionCount: 0 }],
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
    if (!snap.exists()) throw new Error("Ujian tidak ditemukan.");
    const exam = mapExam(examId, snap.data());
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
    transaction.update(examRef, {
      subjects: exam.subjects.filter((subject) => subject.id !== subjectId),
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
  if (!snap.exists()) return;
  if (snap.data().ownerUid !== ownerUid) {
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

export async function getQuestionKeys(
  examId: string,
): Promise<Record<string, QuestionKey>> {
  const snap = await getDocs(
    collection(requireDb(), "exams", examId, "keys"),
  );
  const result: Record<string, QuestionKey> = {};
  snap.docs.forEach((item) => {
    result[item.id] = item.data() as QuestionKey;
  });
  return result;
}
