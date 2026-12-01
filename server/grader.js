import { FieldValue } from "firebase-admin/firestore";
import {
  answerToText,
  correctAnswerText,
  gradeObjective,
  isBlankAnswer,
  normalizeAnswer,
  overallFeedback,
  statusForScore,
} from "../shared/grading.js";
import { getTypeLabel } from "../shared/question-types.js";
import { getAdminServices } from "./admin.js";
import {
  AIError,
  aiConfigured,
  getAIModel,
  gradeWithAI,
} from "./deepseek.js";

export class GradeError extends Error {
  constructor(message, code = "GRADE_ERROR", status = 400) {
    super(message);
    this.name = "GradeError";
    this.code = code;
    this.status = status;
  }
}

function numberOr(value, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : fallback;
}

function dateMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return 0;
}

function objectiveFeedback(status, correctAnswer) {
  if (status === "correct") return "Jawaban benar.";
  if (status === "partial") {
    return "Sebagian jawaban sudah benar, tetapi belum lengkap atau masih ada pilihan yang keliru. Bandingkan dengan kunci.";
  }
  return `Jawaban belum tepat. Kunci: ${correctAnswer || "lihat pembahasan"}.`;
}

function summaryFromAttempt(attemptId, data) {
  return {
    ok: true,
    attemptId,
    alreadyGraded: true,
    score: numberOr(data.score),
    maxScore: numberOr(data.maxScore),
    percentage: numberOr(data.percentage),
    correctCount: numberOr(data.correctCount),
    partialCount: numberOr(data.partialCount),
    wrongCount: numberOr(data.wrongCount),
    blankCount: numberOr(data.blankCount),
    model: String(data.model || getAIModel()),
    aiUsed: Boolean(data.aiUsed),
    gradingNote: String(data.gradingNote || ""),
  };
}

function summaryPayload(attemptId, output) {
  return {
    ok: true,
    attemptId,
    score: output.score,
    maxScore: output.maxScore,
    percentage: output.percentage,
    correctCount: output.correctCount,
    partialCount: output.partialCount,
    wrongCount: output.wrongCount,
    blankCount: output.blankCount,
    model: output.model,
    aiUsed: output.aiUsed,
    gradingNote: output.gradingNote,
  };
}

async function unlockAttempt(db, attemptRef) {
  try {
    await db.runTransaction(async (transaction) => {
      const snap = await transaction.get(attemptRef);
      if (!snap.exists) return;
      if (snap.data()?.status === "grading") {
        transaction.update(attemptRef, {
          status: "in_progress",
          gradingStartedAt: FieldValue.delete(),
        });
      }
    });
  } catch (error) {
    console.error("[soalin:unlock]", error?.message || error);
  }
}

function aiFailure(error) {
  const code = error instanceof AIError ? error.code : "AI_ERROR";
  if (code === "NO_API_KEY") {
    return new GradeError(
      "Penilaian AI belum dikonfigurasi oleh pengelola. Hubungi pembuat ujian.",
      "AI_NOT_CONFIGURED",
      503,
    );
  }
  if (code === "AI_AUTH") {
    return new GradeError(
      "Kunci DeepSeek ditolak server. Periksa environment variable DEEPSEEK_API_KEY.",
      "AI_AUTH",
      502,
    );
  }
  if (code === "AI_TIMEOUT") {
    return new GradeError(
      "Penilaian AI melewati batas waktu. Jawabanmu tersimpan; coba kirim ulang.",
      "AI_TIMEOUT",
      504,
    );
  }
  if (code === "AI_RATE_LIMIT") {
    return new GradeError(
      "Layanan AI sedang sibuk. Tunggu sebentar lalu coba kirim ulang.",
      "AI_RATE_LIMIT",
      503,
    );
  }
  return new GradeError(
    "Penilaian AI belum berhasil. Jawabanmu tersimpan; coba lagi beberapa saat lagi.",
    "AI_FAILED",
    502,
  );
}

export async function gradeAttempt({
  attemptId,
  idToken,
  answersInput,
  fetchImpl = globalThis.fetch,
}) {
  if (!attemptId || typeof attemptId !== "string" || attemptId.length > 160) {
    throw new GradeError("ID percobaan tidak valid.", "BAD_ATTEMPT_ID", 400);
  }
  if (!idToken) {
    throw new GradeError("Sesi masuk tidak ditemukan.", "UNAUTHENTICATED", 401);
  }

  const { auth, db } = getAdminServices();
  let decoded;
  try {
    decoded = await auth.verifyIdToken(idToken);
  } catch {
    throw new GradeError(
      "Sesi masuk tidak valid atau sudah kedaluwarsa. Muat ulang lalu masuk kembali.",
      "UNAUTHENTICATED",
      401,
    );
  }

  const attemptRef = db.collection("attempts").doc(attemptId);
  const firstSnap = await attemptRef.get();
  if (!firstSnap.exists) {
    throw new GradeError("Percobaan ujian tidak ditemukan.", "NOT_FOUND", 404);
  }
  const first = firstSnap.data();
  if (first.studentUid !== decoded.uid) {
    throw new GradeError(
      "Kamu tidak berhak menilai percobaan ini.",
      "FORBIDDEN",
      403,
    );
  }
  if (first.status === "graded") {
    return summaryFromAttempt(attemptId, first);
  }

  let locked;
  try {
    locked = await db.runTransaction(async (transaction) => {
      const snap = await transaction.get(attemptRef);
      if (!snap.exists) {
        throw new GradeError(
          "Percobaan ujian tidak ditemukan.",
          "NOT_FOUND",
          404,
        );
      }
      const data = snap.data();
      if (data.studentUid !== decoded.uid) {
        throw new GradeError(
          "Kamu tidak berhak menilai percobaan ini.",
          "FORBIDDEN",
          403,
        );
      }
      if (data.status === "graded") {
        return { alreadyGraded: true, data };
      }
      const gradingAge = Date.now() - dateMillis(data.gradingStartedAt);
      if (data.status === "grading" && gradingAge < 90_000) {
        throw new GradeError(
          "Percobaan ini sedang dinilai. Tunggu sebentar lalu muat ulang.",
          "GRADING_IN_PROGRESS",
          409,
        );
      }
      if (data.status !== "in_progress" && data.status !== "grading") {
        throw new GradeError(
          "Status percobaan tidak dapat dinilai.",
          "BAD_STATUS",
          409,
        );
      }
      transaction.update(attemptRef, {
        status: "grading",
        gradingStartedAt: FieldValue.serverTimestamp(),
      });
      return { alreadyGraded: false, data };
    });
  } catch (error) {
    if (error instanceof GradeError) throw error;
    throw new GradeError(
      "Tidak dapat memulai penilaian. Coba lagi.",
      "LOCK_FAILED",
      500,
    );
  }

  if (locked.alreadyGraded) {
    return summaryFromAttempt(attemptId, locked.data);
  }

  try {
    const examId = String(locked.data.examId || "");
    if (!examId) {
      throw new GradeError(
        "Percobaan tidak memiliki ujian.",
        "BAD_ATTEMPT",
        400,
      );
    }

    const examSnap = await db.collection("exams").doc(examId).get();
    if (!examSnap.exists) {
      throw new GradeError(
        "Ujian sudah dihapus dan tidak dapat dinilai.",
        "EXAM_DELETED",
        404,
      );
    }
    const exam = { id: examSnap.id, ...examSnap.data() };

    const [questionsSnap, keysSnap] = await Promise.all([
      db
        .collection("exams")
        .doc(examId)
        .collection("questions")
        .orderBy("order")
        .get(),
      db.collection("exams").doc(examId).collection("keys").get(),
    ]);

    if (questionsSnap.empty) {
      throw new GradeError(
        "Ujian tidak memiliki soal yang dapat dinilai.",
        "NO_QUESTIONS",
        400,
      );
    }

    const allQuestions = questionsSnap.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
    // Bekukan jumlah soal pada saat percobaan dimulai. Soal yang ditambahkan
    // setelah murid mulai tidak boleh ikut dinilai sebagai jawaban kosong.
    const snapshotCount =
      Number(locked.data.questionCount) > 0
        ? Math.min(Number(locked.data.questionCount), allQuestions.length)
        : allQuestions.length;
    const questions = allQuestions.slice(0, snapshotCount);
    const keys = {};
    keysSnap.docs.forEach((doc) => {
      keys[doc.id] = doc.data();
    });

    for (const question of questions) {
      if (!keys[question.id]) {
        throw new GradeError(
          `Kunci soal ${question.id} tidak ditemukan.`,
          "KEY_MISSING",
          500,
        );
      }
    }

    const sourceAnswers =
      answersInput &&
      typeof answersInput === "object" &&
      !Array.isArray(answersInput)
        ? answersInput
        : locked.data.answers || {};

    const normalizedAnswers = {};
    for (const question of questions) {
      normalizedAnswers[question.id] = normalizeAnswer(
        question,
        sourceAnswers[question.id],
      );
    }

    const review = [];
    const evaluations = {};
    let subjectiveAnswered = 0;
    let objectiveAnswered = 0;

    for (const question of questions) {
      const key = keys[question.id];
      const answer = normalizedAnswers[question.id];
      const blank = isBlankAnswer(question, answer);

      if (blank) {
        evaluations[question.id] = {
          score: 0,
          status: "blank",
          source: "blank",
          feedback: "Tidak dijawab.",
          correctAnswer: correctAnswerText(question, key),
        };
        continue;
      }

      if (question.type === "short_answer" || question.type === "essay") {
        subjectiveAnswered += 1;
        continue;
      }

      objectiveAnswered += 1;
      const objective = gradeObjective(question, key, answer);
      evaluations[question.id] = {
        ...objective,
        feedback: objectiveFeedback(
          objective.status,
          objective.correctAnswer,
        ),
      };
    }

    if (subjectiveAnswered > 0 && !aiConfigured()) {
      throw new GradeError(
        "Penilaian AI belum dikonfigurasi. Soal isian dan uraian tidak dapat dinilai.",
        "AI_NOT_CONFIGURED",
        503,
      );
    }

    let aiResult = null;
    let gradingNote = "";
    const answeredCount = subjectiveAnswered + objectiveAnswered;

    if (subjectiveAnswered > 0) {
      try {
        aiResult = await gradeWithAI({
          exam,
          questions: questions.filter(
            (question) =>
              evidenceSubjective(question) &&
              !isBlankAnswer(question, normalizedAnswers[question.id]),
          ),
          keys,
          answers: normalizedAnswers,
          fetchImpl,
          deadline: Date.now() + 42_000,
        });
      } catch (error) {
        throw aiFailure(error);
      }
    }

    if (aiResult) {
      for (const question of questions) {
        if (
          !evidenceSubjective(question) ||
          isBlankAnswer(question, normalizedAnswers[question.id])
        ) {
          continue;
        }
        const ai = aiResult.results[question.id];
        if (!ai) {
          throw new GradeError(
            "AI tidak mengembalikan nilai untuk soal uraian/isian.",
            "AI_INCOMPLETE",
            502,
          );
        }
        evaluations[question.id] = {
          score: Math.max(
            0,
            Math.min(question.points, Math.round(Number(ai.score) || 0)),
          ),
          feedback: ai.feedback || "Jawaban telah dinilai oleh AI.",
          correctAnswer: correctAnswerText(question, keys[question.id]),
          source: "ai",
          status: statusForScore(
            Math.max(
              0,
              Math.min(
                question.points,
                Math.round(Number(ai.score) || 0),
              ),
            ),
            question.points,
            false,
          ),
        };
      }
    }

    let totalScore = 0;
    let maxScore = 0;
    const counts = {
      correct: 0,
      partial: 0,
      wrong: 0,
      blank: 0,
    };
    const bySubject = new Map();

    for (const question of questions) {
      const evaluation = evaluations[question.id] || {
        score: 0,
        status: "blank",
        source: "blank",
        feedback: "Tidak dijawab.",
        correctAnswer: correctAnswerText(question, keys[question.id]),
      };
      const score = Math.max(
        0,
        Math.min(question.points, Math.round(Number(evaluation.score) || 0)),
      );
      const status = evaluation.status || statusForScore(score, question.points);
      counts[status] = (counts[status] || 0) + 1;
      totalScore += score;
      maxScore += question.points;

      const subjectKey = question.subjectId || question.subjectName;
      const subject = bySubject.get(subjectKey) || {
        subjectId: question.subjectId || "",
        subjectName: question.subjectName || "Tanpa mapel",
        score: 0,
        maxScore: 0,
        questionCount: 0,
      };
      subject.score += score;
      subject.maxScore += question.points;
      subject.questionCount += 1;
      bySubject.set(subjectKey, subject);

      review.push({
        id: question.id,
        order: question.order,
        subjectId: question.subjectId || "",
        subjectName: question.subjectName || "Tanpa mapel",
        type: question.type,
        typeLabel: getTypeLabel(question.type),
        prompt: question.prompt,
        options: question.options || [],
        left: question.left || [],
        right: question.right || [],
        points: question.points,
        studentAnswer: normalizedAnswers[question.id] ?? null,
        studentAnswerText:
          evaluation.studentAnswerText ||
          (isBlankAnswer(question, normalizedAnswers[question.id])
            ? "(kosong)"
            : answerToText(question, normalizedAnswers[question.id])),
        correctAnswer:
          evaluation.correctAnswer || correctAnswerText(question, keys[question.id]),
        explanation: keys[question.id]?.explanation || "",
        rubric: keys[question.id]?.rubric || [],
        score,
        status,
        feedback: evaluation.feedback || "Jawaban telah dinilai.",
        source: evaluation.source || "objective",
      });
    }

    review.sort((a, b) => (a.order || 0) - (b.order || 0));

    const subjectScores = [...bySubject.values()]
      .map((subject) => ({
        ...subject,
        percentage: subject.maxScore
          ? Math.round((subject.score / subject.maxScore) * 100)
          : 0,
      }))
      .sort((a, b) => a.subjectName.localeCompare(b.subjectName));

    const percentage = maxScore
      ? Math.round((totalScore / maxScore) * 100)
      : 0;
    const weakSubjects = subjectScores
      .filter((subject) => subject.percentage < 70)
      .sort((a, b) => a.percentage - b.percentage)
      .map((subject) => subject.subjectName);

    const startedAt = dateMillis(locked.data.startedAt);
    const durationSeconds = startedAt
      ? Math.max(0, Math.min(2_592_000, Math.round((Date.now() - startedAt) / 1000)))
      : 0;

    if (!gradingNote) {
      const hasSubjectiveQuestions = questions.some((question) =>
        evidenceSubjective(question),
      );
      if (answeredCount === 0) {
        gradingNote = "Tidak ada jawaban yang dikirim; semua soal bernilai 0.";
      } else if (subjectiveAnswered === 0) {
        gradingNote = hasSubjectiveQuestions
          ? "Tidak ada jawaban isian/uraian yang perlu dinilai AI. Skor dihitung dari kunci dan jawaban kosong."
          : "Seluruh soal pada percobaan ini objektif; skor dihitung otomatis dari kunci.";
      }
    }

    const output = {
      status: "graded",
      score: totalScore,
      maxScore,
      percentage,
      correctCount: counts.correct || 0,
      partialCount: counts.partial || 0,
      wrongCount: counts.wrong || 0,
      blankCount: counts.blank || 0,
      subjectScores,
      overallFeedback: overallFeedback(percentage, weakSubjects),
      reviewCount: review.length,
      model: aiResult?.model || getAIModel(),
      aiUsed: Boolean(aiResult?.aiUsed),
      gradingNote,
      gradingUsage: aiResult?.usage || null,
      durationSeconds,
      gradedAt: FieldValue.serverTimestamp(),
      gradedAtIso: new Date().toISOString(),
      submittedAt: FieldValue.serverTimestamp(),
      gradingStartedAt: FieldValue.delete(),
      // Dokumen attempt tidak lagi menyimpan seluruh jawaban; rincian ada
      // di subkoleksi review agar tidak melewati batas 1 MiB Firestore.
      answers: FieldValue.delete(),
    };

    const studentRef = db.collection("users").doc(decoded.uid);
    const reviewRef = attemptRef.collection("review");
    await db.runTransaction(async (transaction) => {
      const snap = await transaction.get(attemptRef);
      if (!snap.exists) {
        throw new GradeError(
          "Percobaan hilang saat penilaian.",
          "NOT_FOUND",
          404,
        );
      }
      if (snap.data()?.status === "graded") return;
      transaction.update(attemptRef, output);
      for (const item of review) {
        transaction.set(reviewRef.doc(item.id), item);
      }
      transaction.set(
        studentRef,
        {
          stats: {
            attempts: FieldValue.increment(1),
            totalScore: FieldValue.increment(totalScore),
            totalMax: FieldValue.increment(maxScore),
            lastPercentage: percentage,
            lastGradedAt: FieldValue.serverTimestamp(),
          },
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
    });

    return summaryPayload(attemptId, output);
  } catch (error) {
    await unlockAttempt(db, attemptRef);
    if (error instanceof GradeError) throw error;
    console.error("[soalin:grade]", error?.message || error);
    throw new GradeError(
      "Penilaian belum berhasil. Jawabanmu tersimpan; coba lagi.",
      "GRADE_FAILED",
      500,
    );
  }
}

function evidenceSubjective(question) {
  return question.type === "short_answer" || question.type === "essay";
}
