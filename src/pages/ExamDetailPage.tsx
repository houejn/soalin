import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getExam, listStudentAttempts, startAttempt } from "../lib/db";
import { friendlyError, logError } from "../lib/errors";
import { formatDate, formatDurationMinutes, percentage } from "../lib/format";
import type { Attempt, Exam } from "../types";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { PageHeading } from "../components/PageHeading";
import { RichText } from "../components/RichText";

export function ExamDetailPage() {
  const { examId = "" } = useParams();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [exam, setExam] = useState<Exam | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [startError, setStartError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      const [loadedExam, loadedAttempts] = await Promise.all([
        getExam(examId),
        listStudentAttempts(profile.uid),
      ]);
      setExam(loadedExam);
      setAttempts(loadedAttempts.filter((attempt) => attempt.examId === examId));
    } catch (loadError) {
      logError("exam-detail", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [examId, profile]);

  useEffect(() => {
    void load();
  }, [load]);

  const isOwner = Boolean(profile && exam && profile.uid === exam.ownerUid);
  const inProgress = attempts.find((attempt) => attempt.status === "in_progress");
  const lastGraded = attempts.find((attempt) => attempt.status === "graded");

  async function handleStart() {
    if (!exam || !profile) return;
    setBusy(true);
    setStartError("");
    setConfirmOpen(false);
    try {
      const attemptId = await startAttempt(exam, profile);
      navigate(`/kerjakan/${attemptId}`);
    } catch (startFailure) {
      setStartError(friendlyError(startFailure));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading label="Memuat ujian…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!exam) return <EmptyState title="Ujian tidak ditemukan" />;

  const startLabel = lastGraded ? "Kerjakan ulang" : "Mulai";

  return (
    <div className="exam-detail">
      <Breadcrumbs
        items={[{ label: "Beranda", to: "/" }, { label: exam.title }]}
      />
      <PageHeading
        title={exam.title}
        subtitle={
          <>
            {exam.ownerHandle ? (
              <Link to={`/u/${exam.ownerHandle}`}>{exam.ownerName}</Link>
            ) : (
              exam.ownerName
            )}{" "}
            · {exam.questionCount} soal · {exam.maxScore} poin
            {exam.durationMinutes > 0
              ? ` · ${formatDurationMinutes(exam.durationMinutes)}`
              : ""}
          </>
        }
        actions={
          isOwner ? (
            <>
              <Link
                className="button button-primary"
                to={`/ujian/${exam.id}/tambah-soal`}
              >
                Tambah soal
              </Link>
              <Link className="button" to={`/ujian/${exam.id}/kelola`}>
                Kelola
              </Link>
            </>
          ) : inProgress ? (
            <Link
              className="button button-primary"
              to={`/kerjakan/${inProgress.id}`}
            >
              Lanjutkan
            </Link>
          ) : (
            <button
              type="button"
              className="button button-primary"
              onClick={() => setConfirmOpen(true)}
              disabled={busy || exam.questionCount === 0}
            >
              {startLabel}
            </button>
          )
        }
      />

      {startError ? <Notice kind="error">{startError}</Notice> : null}

      <article className="detail-main">
        {exam.description ? (
          <div className="content-text exam-description">
            <RichText text={exam.description} />
          </div>
        ) : null}

        {lastGraded ? (
          <p className="exam-last-score">
            Hasil terakhir: {lastGraded.score}/{lastGraded.maxScore} (
            {percentage(lastGraded.score || 0, lastGraded.maxScore)}%) ·{" "}
            <Link to={`/hasil/${lastGraded.id}`}>Lihat pembahasan</Link>
          </p>
        ) : null}

        <p className="muted small exam-created">
          Dibuat {formatDate(exam.createdAt)}
          {exam.visibility === "unlisted" ? " · tautan saja" : ""}
        </p>
      </article>

      <Modal
        open={confirmOpen}
        title="Mulai mengerjakan?"
        onClose={() => {
          if (!busy) setConfirmOpen(false);
        }}
        footer={
          <>
            <button
              type="button"
              className="button"
              onClick={() => setConfirmOpen(false)}
              disabled={busy}
            >
              Batal
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => void handleStart()}
              disabled={busy}
            >
              {busy ? "Menyiapkan…" : "Mulai"}
            </button>
          </>
        }
      >
        <p>Waktu mulai berjalan setelah kamu menekan mulai.</p>
        <p className="muted small">Jawaban tersimpan otomatis.</p>
      </Modal>
    </div>
  );
}
