import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getAttempt, getExam, listQuestions, saveAttemptAnswers } from "../lib/db";
import { ApiError, requestGrade } from "../lib/api";
import { friendlyError, logError } from "../lib/errors";
import {
  formatDate,
  formatSeconds,
  toDate,
} from "../lib/format";
import {
  isQuestionAnswered,
  normalizeAnswer,
} from "../../shared/grading.js";
import { getTypeLabel } from "../../shared/question-types.js";
import type { Attempt, Exam, PublicQuestion } from "../types";
import { AnswerEditor } from "../components/AnswerEditor";
import { RichText } from "../components/RichText";
import {
  ErrorState,
  Loading,
  Notice,
} from "../components/Feedback";
import { Modal } from "../components/Modal";
import { TypeBadge } from "../components/TypeBadge";

type Answers = Record<string, unknown>;
type SaveStatus = "idle" | "saving" | "saved" | "error";

function sanitizeAnswers(
  questions: PublicQuestion[],
  answers: Answers,
): Answers {
  const output: Answers = {};
  for (const question of questions) {
    const value = normalizeAnswer(question, answers[question.id]);
    if (value === undefined) continue;
    if (question.type === "multiple_choice_complex") {
      if (!Array.isArray(value) || value.length === 0) continue;
    } else if (question.type === "matching") {
      if (
        !value ||
        typeof value !== "object" ||
        Object.keys(value).length === 0
      ) {
        continue;
      }
    } else if (question.type === "true_false") {
      if (typeof value !== "boolean") continue;
    } else if (!String(value).trim()) {
      continue;
    }
    output[question.id] = value;
  }
  return output;
}

export function AttemptPage() {
  const { attemptId = "" } = useParams();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [grading, setGrading] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const answersRef = useRef<Answers>({});
  const hydratedRef = useRef(false);
  const questionsRef = useRef<PublicQuestion[]>([]);
  const lastSavedRef = useRef("");
  const saveTimerRef = useRef<number | null>(null);
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const mountedRef = useRef(true);
  const autoSubmitRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    hydratedRef.current = false;
    setHydrated(false);
    try {
      const loadedAttempt = await getAttempt(attemptId);
      if (!loadedAttempt) {
        setError("Percobaan ujian tidak ditemukan.");
        return;
      }
      if (loadedAttempt.studentUid !== profile.uid) {
        setError("Halaman pengerjaan hanya dapat dibuka oleh pemilik percobaan.");
        return;
      }
      setAttempt(loadedAttempt);
      if (loadedAttempt.status === "graded") {
        navigate(`/hasil/${loadedAttempt.id}`, { replace: true });
        return;
      }
      const loadedExam = await getExam(loadedAttempt.examId);
      if (!loadedExam) {
        setError(
          "Ujian sudah dihapus oleh pembuatnya. Jawaban tidak dapat dikirim.",
        );
        return;
      }
      const loadedQuestions = await listQuestions(loadedExam.id);
      setExam(loadedExam);
      setQuestions(loadedQuestions);
      questionsRef.current = loadedQuestions;

      const storageKey = `soalin:attempt:${attemptId}`;
      let initialAnswers: Answers = loadedAttempt.answers || {};
      let usedLocal = false;
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const local = JSON.parse(raw) as {
            answers?: Answers;
            savedAt?: number;
          };
          const serverTime = loadedAttempt.updatedAt?.toMillis?.() || 0;
          if (
            local.answers &&
            typeof local.savedAt === "number" &&
            local.savedAt > serverTime
          ) {
            initialAnswers = local.answers;
            usedLocal = true;
          }
        }
      } catch {
        // Data lokal rusak; abaikan.
      }

      setAnswers(initialAnswers);
      answersRef.current = initialAnswers;
      lastSavedRef.current = JSON.stringify(loadedAttempt.answers || {});
      setSaveStatus(usedLocal ? "idle" : "saved");
      hydratedRef.current = true;
      setHydrated(true);
    } catch (loadError) {
      logError("attempt", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [attemptId, profile, navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const startTime = useMemo(
    () => toDate(attempt?.startedAt)?.getTime() || now,
    [attempt?.startedAt, now],
  );
  const elapsed = Math.max(0, Math.floor((now - startTime) / 1000));
  const limit = (attempt?.durationMinutes || 0) * 60;
  const remaining = limit > 0 ? Math.max(0, limit - elapsed) : 0;
  const timeExpired = limit > 0 && remaining <= 0;
  const locked = timeExpired || grading;

  const answeredCount = useMemo(
    () =>
      questions.filter((question) =>
        isQuestionAnswered(question, answers[question.id]),
      ).length,
    [questions, answers],
  );
  const progress =
    questions.length > 0
      ? Math.round((answeredCount / questions.length) * 100)
      : 0;

  const questionGroups = useMemo(() => {
    const groups = new Map<
      string,
      { name: string; items: Array<{ question: PublicQuestion; index: number }> }
    >();
    questions.forEach((question, index) => {
      const key = question.subjectId || question.subjectName;
      const group = groups.get(key) || {
        name: question.subjectName,
        items: [],
      };
      group.items.push({ question, index });
      groups.set(key, group);
    });
    return [...groups.values()];
  }, [questions]);

  const persist = useCallback(async (nextAnswers: Answers) => {
    if (!hydratedRef.current) return;
    const sanitized = sanitizeAnswers(
      questionsRef.current,
      nextAnswers,
    );
    const serialized = JSON.stringify(sanitized);
    try {
      localStorage.setItem(
        `soalin:attempt:${attemptId}`,
        JSON.stringify({ answers: sanitized, savedAt: Date.now() }),
      );
    } catch {
      // Penyimpanan lokal bisa penuh/diblokir; server tetap menjadi acuan.
    }
    if (serialized === lastSavedRef.current) {
      setSaveStatus("saved");
      return;
    }
    setSaveStatus("saving");
    saveChainRef.current = saveChainRef.current
      .catch(() => undefined)
      .then(() => saveAttemptAnswers(attemptId, sanitized))
      .then(() => {
        lastSavedRef.current = serialized;
        if (mountedRef.current) setSaveStatus("saved");
      })
      .catch((saveError) => {
        logError("attempt-save", saveError);
        if (mountedRef.current) setSaveStatus("error");
      });
    await saveChainRef.current;
  }, [attemptId]);

  const saveNow = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    await persist(answersRef.current);
  }, [persist]);

  useEffect(() => {
    if (!hydrated || !attempt || attempt.status !== "in_progress") return;
    const serialized = JSON.stringify(
      sanitizeAnswers(questions, answers),
    );
    localStorage.setItem(
      `soalin:attempt:${attemptId}`,
      JSON.stringify({ answers: JSON.parse(serialized), savedAt: Date.now() }),
    );
    if (serialized === lastSavedRef.current) {
      setSaveStatus("saved");
      return;
    }
    setSaveStatus("saving");
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void saveNow();
    }, 650);
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [answers, attempt, attemptId, hydrated, questions, saveNow]);

  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === "hidden") {
        void saveNow();
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [saveNow]);

  const handleSubmit = useCallback(
    async (automatic = false) => {
      if (grading) return;
      setConfirmOpen(false);
      setGrading(true);
      setSubmitError("");
      setAutoSubmitted(automatic);
      try {
        await saveNow();
        const compact = sanitizeAnswers(questionsRef.current, answersRef.current);
        await requestGrade(attemptId, compact);
        navigate(`/hasil/${attemptId}`, { replace: true });
      } catch (submitFailure) {
        logError("attempt-submit", submitFailure);
        if (
          submitFailure instanceof ApiError &&
          submitFailure.code === "ATTEMPT_ALREADY_GRADED"
        ) {
          navigate(`/hasil/${attemptId}`, { replace: true });
          return;
        }
        setSubmitError(
          submitFailure instanceof ApiError
            ? submitFailure.message
            : friendlyError(submitFailure),
        );
      } finally {
        if (mountedRef.current) setGrading(false);
      }
    },
    [attemptId, grading, navigate, saveNow],
  );

  useEffect(() => {
    if (!hydrated || !timeExpired || autoSubmitRef.current || !attempt) {
      return;
    }
    autoSubmitRef.current = true;
    void handleSubmit(true);
  }, [hydrated, timeExpired, attempt, handleSubmit]);

  useEffect(() => {
    if (!attempt) return;
    function beforeUnload(event: BeforeUnloadEvent) {
      if (attempt?.status === "in_progress" && !timeExpired) {
        event.preventDefault();
        event.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [attempt, timeExpired]);

  function scrollToQuestion(id: string) {
    document.getElementById(`question-${id}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  if (loading) return <Loading label="Menyiapkan lembar ujian…" />;
  if (error) {
    return (
      <div>
        <ErrorState message={error} />
        <p>
          <Link to="/">Kembali ke beranda</Link>
        </p>
      </div>
    );
  }
  if (!attempt || !exam) return <Loading />;

  return (
    <div className="attempt-page">
      <div className="attempt-top panel">
        <div className="attempt-title">
          <div>
            <p className="muted small">
              {exam.ownerName} · {formatDate(attempt.startedAt)}
            </p>
            <h1>{attempt.examTitle}</h1>
          </div>
          <div className="attempt-progress">
            <div className="progress-label">
              <span>
                {answeredCount}/{questions.length} soal dijawab
              </span>
              <strong>{progress}%</strong>
            </div>
            <div className="progress-track">
              <span
                className="progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
        <div className="attempt-meta">
          <span>{questions.length} soal</span>
          <span>{attempt.maxScore} poin</span>
          <span>
            {attempt.durationMinutes > 0
              ? `${attempt.durationMinutes} menit`
              : "Tanpa batas waktu"}
          </span>
          <span className={`save-state save-${saveStatus}`}>
            {saveStatus === "saving"
              ? "Menyimpan draf…"
              : saveStatus === "saved"
                ? "Draf tersimpan"
                : saveStatus === "error"
                  ? "Draf gagal disimpan"
                  : "Draf lokal tersimpan"}
          </span>
        </div>
      </div>

      {submitError ? (
        <Notice kind="error" title="Penilaian belum berhasil">
          <p>{submitError}</p>
          <p>
            Jawabanmu tidak hilang. Periksa koneksi lalu kirim ulang.
          </p>
          <button
            type="button"
            className="button button-primary button-small"
            onClick={() => void handleSubmit(timeExpired)}
            disabled={grading}
          >
            {grading ? "Mencoba lagi…" : "Kirim ulang untuk dinilai"}
          </button>
        </Notice>
      ) : null}

      {timeExpired ? (
        <Notice kind="warning" title="Waktu habis">
          Waktu pengerjaan sudah habis. Jawaban tidak dapat diubah lagi.
          {autoSubmitted
            ? " Sistem sudah mencoba mengirim jawaban secara otomatis."
            : ""}
        </Notice>
      ) : null}

      <div className="attempt-layout">
        <div className="attempt-main">
          {questionGroups.map((group) => (
            <section className="attempt-section" key={group.name}>
              {exam.mode === "grouped" ? (
                <div className="attempt-section-head">
                  <h2>{group.name}</h2>
                  <span className="muted small">{group.items.length} soal</span>
                </div>
              ) : null}
              {group.items.map(({ question, index }) => {
                const answered = isQuestionAnswered(
                  question,
                  answers[question.id],
                );
                return (
                  <article
                    className={`question-card${answered ? " question-answered" : ""}`}
                    id={`question-${question.id}`}
                    key={question.id}
                  >
                    <div className="question-head">
                      <div>
                        <span className="question-number">Soal {index + 1}</span>
                        <TypeBadge type={question.type} />
                        <span className="muted small">
                          {question.points} poin
                        </span>
                      </div>
                      <span className={`question-state${answered ? " answered" : ""}`}>
                        {answered ? "Terjawab" : "Belum dijawab"}
                      </span>
                    </div>
                    <div className="question-prompt">
                      <RichText text={question.prompt} />
                    </div>
                    <AnswerEditor
                      question={question}
                      value={answers[question.id]}
                      onChange={(value) => {
                        if (locked) return;
                        setAnswers((current) => ({
                          ...current,
                          [question.id]: value,
                        }));
                      }}
                      disabled={locked}
                    />
                  </article>
                );
              })}
            </section>
          ))}

          <div className="submit-bar panel">
            <div>
              <strong>
                {answeredCount} dari {questions.length} soal terjawab
              </strong>
              <p className="muted small">
                Setelah dikirim, jawaban akan dinilai dan tidak dapat diubah.
              </p>
            </div>
            <button
              type="button"
              className="button button-primary"
              onClick={() => setConfirmOpen(true)}
              disabled={locked || questions.length === 0}
            >
              {grading ? "Menilai…" : "Kirim & nilai"}
            </button>
          </div>
        </div>

        <aside className="attempt-side">
          <div className="side-card timer-card">
            <h2>{attempt.durationMinutes > 0 ? "Sisa waktu" : "Waktu berjalan"}</h2>
            <div className={`timer${remaining > 0 && remaining < 300 ? " timer-warning" : ""}`}>
              {formatSeconds(attempt.durationMinutes > 0 ? remaining : elapsed)}
            </div>
            <p className="muted small">
              Mulai {formatDate(attempt.startedAt)}
            </p>
          </div>

          <div className="side-card">
            <div className="side-card-head">
              <h2>Navigasi soal</h2>
              <span className="muted small">{answeredCount} terjawab</span>
            </div>
            <div className="question-nav">
              {questions.map((question, index) => {
                const answered = isQuestionAnswered(
                  question,
                  answers[question.id],
                );
                return (
                  <button
                    type="button"
                    key={question.id}
                    className={answered ? "nav-number answered" : "nav-number"}
                    onClick={() => scrollToQuestion(question.id)}
                    aria-label={`Ke soal ${index + 1}${answered ? ", terjawab" : ""}`}
                  >
                    {index + 1}
                  </button>
                );
              })}
            </div>
            <p className="legend small muted">
              <span className="legend-box" /> terjawab
            </p>
          </div>

          <div className="side-card">
            <h2>Petunjuk</h2>
            <ul className="small muted plain-list">
              <li>Jawaban disimpan otomatis ke server.</li>
              <li>Soal objektif dinilai dari kunci.</li>
              <li>Isian dan uraian dinilai AI.</li>
              <li>Kunci dan pembahasan tampil setelah dikirim.</li>
            </ul>
          </div>
        </aside>
      </div>

      <Modal
        open={confirmOpen}
        title="Kirim jawaban sekarang?"
        onClose={() => setConfirmOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="button"
              onClick={() => setConfirmOpen(false)}
              disabled={grading}
            >
              Periksa lagi
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => void handleSubmit(false)}
              disabled={grading}
            >
              {grading ? "Mengirim…" : "Kirim & nilai"}
            </button>
          </>
        }
      >
        <p>
          {answeredCount} dari {questions.length} soal sudah dijawab.
          {answeredCount < questions.length
            ? ` Masih ada ${questions.length - answeredCount} soal kosong yang akan bernilai 0.`
            : " Semua soal sudah dijawab."}
        </p>
        <p className="muted small">
          Penilaian isian dan uraian dapat memerlukan beberapa detik. Jangan
          tutup halaman sampai hasil muncul.
        </p>
      </Modal>
    </div>
  );
}
