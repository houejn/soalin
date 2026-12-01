import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getAttempt,
  getExam,
  listQuestions,
  saveAttemptAnswers,
} from "../lib/db";
import { ApiError, requestGrade } from "../lib/api";
import { friendlyError, logError } from "../lib/errors";
import { formatDate, formatSeconds, toDate } from "../lib/format";
import {
  isQuestionAnswered,
  normalizeAnswer,
} from "../../shared/grading.js";
import { getTypeLabel } from "../../shared/question-types.js";
import type { Attempt, Exam, PublicQuestion } from "../types";
import { AnswerEditor } from "../components/AnswerEditor";
import { RichText } from "../components/RichText";
import { ErrorState, Loading, Notice } from "../components/Feedback";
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
      if (!value || typeof value !== "object" || Object.keys(value).length === 0) {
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
  const [currentIndex, setCurrentIndex] = useState(0);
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
        setError("Ujian sudah dihapus oleh pembuatnya. Jawaban tidak dapat dikirim.");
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
      const firstUnanswered = loadedQuestions.findIndex(
        (question) => !isQuestionAnswered(question, initialAnswers[question.id]),
      );
      setCurrentIndex(firstUnanswered >= 0 ? firstUnanswered : 0);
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

  const navGroups = useMemo(() => {
    const groups = new Map<
      string,
      { label: string; items: Array<{ question: PublicQuestion; index: number }> }
    >();
    questions.forEach((question, index) => {
      const group = groups.get(question.type) || {
        label: getTypeLabel(question.type),
        items: [],
      };
      group.items.push({ question, index });
      groups.set(question.type, group);
    });
    return [...groups.values()];
  }, [questions]);

  const currentQuestion = questions[currentIndex];

  const persist = useCallback(
    async (nextAnswers: Answers) => {
      if (!hydratedRef.current) return;
      const sanitized = sanitizeAnswers(questionsRef.current, nextAnswers);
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
    },
    [attemptId],
  );

  const saveNow = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    await persist(answersRef.current);
  }, [persist]);

  useEffect(() => {
    if (!hydrated || !attempt || attempt.status !== "in_progress") return;
    const serialized = JSON.stringify(sanitizeAnswers(questions, answers));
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
      if (document.visibilityState === "hidden") void saveNow();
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
    if (!hydrated || !timeExpired || autoSubmitRef.current || !attempt) return;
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

  function goTo(index: number) {
    const next = Math.min(Math.max(index, 0), Math.max(questions.length - 1, 0));
    setCurrentIndex(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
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
  if (!currentQuestion) {
    return <Notice kind="warning">Ujian ini belum memiliki soal.</Notice>;
  }

  const answered = isQuestionAnswered(currentQuestion, answers[currentQuestion.id]);
  const isLast = currentIndex >= questions.length - 1;
  const timeValue = attempt.durationMinutes > 0 ? remaining : elapsed;

  return (
    <div className="attempt-page">
      <header className="attempt-head">
        <div>
          <p className="muted small">
            {exam.ownerHandle ? (
              <Link to={`/u/${exam.ownerHandle}`}>{exam.ownerName}</Link>
            ) : (
              exam.ownerName
            )}{" "}
            · {formatDate(attempt.startedAt)}
          </p>
          <h1>{attempt.examTitle}</h1>
        </div>
        <div className="attempt-head-meta">
          <span>
            {answeredCount}/{questions.length} terjawab
          </span>
          <span>{attempt.maxScore} poin</span>
          <span className={`save-state save-${saveStatus}`}>
            {saveStatus === "saving"
              ? "Menyimpan…"
              : saveStatus === "error"
                ? "Gagal menyimpan"
                : "Tersimpan"}
          </span>
        </div>
      </header>

      <div className="attempt-status-mobile">
        <span>
          {answeredCount}/{questions.length} · {progress}%
        </span>
        <strong className={remaining > 0 && remaining < 300 ? "timer-warning" : ""}>
          {attempt.durationMinutes > 0
            ? formatSeconds(remaining)
            : formatSeconds(elapsed)}
        </strong>
      </div>

      {submitError ? (
        <Notice kind="error" title="Penilaian belum berhasil">
          <p>{submitError}</p>
          <button
            type="button"
            className="button button-primary button-small"
            onClick={() => void handleSubmit(timeExpired)}
            disabled={grading}
          >
            {grading ? "Mencoba lagi…" : "Kirim ulang"}
          </button>
        </Notice>
      ) : null}

      {timeExpired ? (
        <Notice kind="warning" title="Waktu habis">
          Jawaban tidak dapat diubah lagi.
          {autoSubmitted ? " Jawaban sedang dikirim otomatis." : ""}
        </Notice>
      ) : null}

      <div className="attempt-layout">
        <div className="attempt-main">
          <article
            className={`question-card${answered ? " question-answered" : ""}`}
          >
            <div className="question-head">
              <div>
                <span className="question-number">
                  Soal {currentIndex + 1} / {questions.length}
                </span>
                <TypeBadge type={currentQuestion.type} />
                <span className="muted small">{currentQuestion.points} poin</span>
              </div>
              <span className={`question-state${answered ? " answered" : ""}`}>
                {answered ? "Terjawab" : "Belum dijawab"}
              </span>
            </div>
            {exam.mode === "grouped" ? (
              <p className="question-subject">{currentQuestion.subjectName}</p>
            ) : null}
            <div className="question-prompt">
              <RichText text={currentQuestion.prompt} />
            </div>
            <AnswerEditor
              question={currentQuestion}
              value={answers[currentQuestion.id]}
              onChange={(value) => {
                if (locked) return;
                setAnswers((current) => ({
                  ...current,
                  [currentQuestion.id]: value,
                }));
              }}
              disabled={locked}
            />
          </article>

          <div className="question-actions">
            <button
              type="button"
              className="button"
              onClick={() => goTo(currentIndex - 1)}
              disabled={currentIndex === 0}
            >
              Sebelumnya
            </button>
            <span className="muted small">
              {answeredCount}/{questions.length} terjawab
            </span>
            {isLast ? (
              <button
                type="button"
                className="button button-primary"
                onClick={() => setConfirmOpen(true)}
                disabled={locked}
              >
                {grading ? "Menilai…" : "Kirim & nilai"}
              </button>
            ) : (
              <button
                type="button"
                className="button button-primary"
                onClick={() => goTo(currentIndex + 1)}
              >
                Berikutnya
              </button>
            )}
          </div>
        </div>

        <aside className="attempt-side">
          <div className="attempt-timer-desktop">
            <span className="muted small">
              {attempt.durationMinutes > 0 ? "Sisa waktu" : "Waktu"}
            </span>
            <strong
              className={`timer${remaining > 0 && remaining < 300 ? " timer-warning" : ""}`}
            >
              {formatSeconds(timeValue)}
            </strong>
          </div>

          <div className="nav-scroll">
            <p className="side-label">Navigasi soal</p>
            {navGroups.map((group) => (
              <div className="nav-group" key={group.label}>
                <span className="nav-group-label">{group.label}</span>
                <div className="question-nav">
                  {group.items.map(({ question, index }) => {
                    const isAnswered = isQuestionAnswered(
                      question,
                      answers[question.id],
                    );
                    return (
                      <button
                        type="button"
                        key={question.id}
                        className={`nav-number${isAnswered ? " answered" : ""}${index === currentIndex ? " current" : ""}`}
                        onClick={() => goTo(index)}
                        aria-label={`Ke soal ${index + 1}${isAnswered ? ", terjawab" : ""}`}
                      >
                        {index + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>

      <Modal
        open={confirmOpen}
        title="Kirim jawaban?"
        onClose={() => setConfirmOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="button"
              onClick={() => setConfirmOpen(false)}
              disabled={grading}
            >
              Kembali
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
          {answeredCount}/{questions.length} soal terjawab. Jawaban yang kosong
          bernilai 0.
        </p>
      </Modal>
    </div>
  );
}
