import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getExam, listStudentAttempts, startAttempt } from "../lib/db";
import { friendlyError, logError } from "../lib/errors";
import {
  formatDate,
  formatDurationMinutes,
  percentage,
} from "../lib/format";
import type { Attempt, Exam } from "../types";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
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

  return (
    <div>
      <Breadcrumbs
        items={[
          { label: "Beranda", to: "/" },
          { label: exam.title },
        ]}
      />
      <PageHeading
        title={exam.title}
        subtitle={
          <>
            {exam.ownerName} · {exam.questionCount} soal · {exam.maxScore} poin
            {exam.durationMinutes > 0
              ? ` · ${formatDurationMinutes(exam.durationMinutes)}`
              : " · tanpa batas waktu"}
          </>
        }
        actions={
          isOwner ? (
            <>
              <Link className="button button-primary" to={`/ujian/${exam.id}/tambah-soal`}>
                Tambah soal
              </Link>
              <Link className="button" to={`/ujian/${exam.id}/kelola`}>
                Kelola
              </Link>
            </>
          ) : inProgress ? (
            <Link className="button button-primary" to={`/kerjakan/${inProgress.id}`}>
              Lanjutkan
            </Link>
          ) : (
            <button
              type="button"
              className="button button-primary"
              onClick={handleStart}
              disabled={busy || exam.questionCount === 0}
            >
              {busy
                ? "Menyiapkan…"
                : lastGraded
                  ? "Kerjakan ulang"
                  : "Mulai ujian"}
            </button>
          )
        }
      />

      {startError ? <Notice kind="error">{startError}</Notice> : null}

      <div className="detail-layout">
        <article className="detail-main">
          <section className="detail-section">
            <h2>Petunjuk</h2>
            <div className="content-text">
              {exam.description ? (
                <RichText text={exam.description} />
              ) : (
                <p className="muted">
                  Kerjakan seluruh soal. Jawaban isian dan uraian dinilai AI
                  berdasarkan jawaban acuan dan rubrik.
                </p>
              )}
            </div>
          </section>

          <section className="detail-section">
            <div className="section-head">
              <h2>Bagian</h2>
              <span className="muted small">
                {exam.mode === "grouped"
                  ? `${exam.subjects.length} bagian`
                  : "satu mapel"}
              </span>
            </div>
            <div className="section-list">
              {exam.subjects.map((subject, index) => (
                <div className="section-row" key={subject.id}>
                  <span className="section-index">{index + 1}</span>
                  <span>{subject.name}</span>
                  <span className="muted small">{subject.questionCount} soal</span>
                </div>
              ))}
            </div>
            <p className="muted small">
              Setiap bagian berisi satu mapel. Soal tidak tercampur antar bagian.
            </p>
          </section>

          {lastGraded ? (
            <section className="detail-section">
              <h2>Hasil terakhir</h2>
              <p>
                {lastGraded.score}/{lastGraded.maxScore} (
                {percentage(lastGraded.score || 0, lastGraded.maxScore)}%) ·{" "}
                {formatDate(lastGraded.gradedAt)}
              </p>
              <Link className="button button-small" to={`/hasil/${lastGraded.id}`}>
                Lihat pembahasan
              </Link>
            </section>
          ) : null}

          <p className="muted small">
            Dibuat {formatDate(exam.createdAt)}
            {exam.visibility === "unlisted" ? " · tautan saja" : ""}
          </p>
        </article>

        <aside className="detail-aside">
          {!isOwner ? (
            <>
              {inProgress ? (
                <Link className="button button-primary button-block" to={`/kerjakan/${inProgress.id}`}>
                  Lanjutkan ujian
                </Link>
              ) : (
                <button
                  type="button"
                  className="button button-primary button-block"
                  onClick={handleStart}
                  disabled={busy || exam.questionCount === 0}
                >
                  {busy ? "Menyiapkan…" : "Mulai sekarang"}
                </button>
              )}
              <p className="small muted">
                Waktu mulai dihitung saat tombol ditekan. Jawaban disimpan
                otomatis.
              </p>
            </>
          ) : (
            <>
              <Link className="button button-primary button-block" to={`/ujian/${exam.id}/kelola`}>
                Buka halaman kelola
              </Link>
              <p className="small muted">
                Tambahkan soal, atur bagian, dan lihat hasil.
              </p>
            </>
          )}
          <button
            type="button"
            className="button button-block button-small"
            onClick={() => {
              void navigator.clipboard?.writeText(window.location.href);
            }}
          >
            Salin tautan
          </button>
        </aside>
      </div>
    </div>
  );
}
