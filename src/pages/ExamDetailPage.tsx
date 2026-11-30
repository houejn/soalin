import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getExam, listStudentAttempts, startAttempt } from "../lib/db";
import { friendlyError, logError } from "../lib/errors";
import {
  formatDate,
  formatDurationMinutes,
  percentage,
  plural,
} from "../lib/format";
import {
  getTypeLabel,
  QUESTION_TYPES,
} from "../../shared/question-types.js";
import type { Attempt, Exam, QuestionType } from "../types";
import { Breadcrumbs } from "../components/Breadcrumbs";
import {
  EmptyState,
  ErrorState,
  Loading,
  Notice,
} from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";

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
  const inProgress = useMemo(
    () =>
      attempts
        .filter((attempt) => attempt.status === "in_progress")
        .sort(
          (a, b) =>
            (b.startedAt?.toMillis?.() || 0) -
            (a.startedAt?.toMillis?.() || 0),
        )[0],
    [attempts],
  );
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
  if (!exam) {
    return (
      <EmptyState title="Ujian tidak ditemukan">
        Tautan mungkin salah atau ujian sudah dihapus.
      </EmptyState>
    );
  }

  const typeRows = QUESTION_TYPES.filter(
    (type) => (exam.typeCounts?.[type.id as QuestionType] || 0) > 0,
  );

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
            Examiner:{" "}
            <Link to={`/u/${exam.ownerHandle}`}>{exam.ownerName}</Link> ·{" "}
            {plural(exam.questionCount, "soal", "soal")} ·{" "}
            {plural(exam.maxScore, "poin", "poin")}
          </>
        }
        actions={
          isOwner ? (
            <>
              <Link className="button" to={`/ujian/${exam.id}/kelola`}>
                Kelola soal
              </Link>
            </>
          ) : inProgress ? (
            <Link
              className="button button-primary"
              to={`/kerjakan/${inProgress.id}`}
            >
              Lanjutkan ujian
            </Link>
          ) : (
            <button
              type="button"
              className="button button-primary"
              onClick={handleStart}
              disabled={busy || exam.questionCount === 0}
            >
              {busy ? "Menyiapkan…" : lastGraded ? "Kerjakan ulang" : "Mulai ujian"}
            </button>
          )
        }
      />

      {startError ? <Notice kind="error">{startError}</Notice> : null}

      <div className="exam-detail-layout">
        <div className="exam-detail-main">
          <section className="panel">
            <div className="panel-heading">
              <h2>Ringkasan ujian</h2>
              {exam.visibility === "unlisted" ? (
                <span className="panel-hint">Tautan saja</span>
              ) : (
                <span className="panel-hint">Publik</span>
              )}
            </div>
            <div className="panel-body">
              <p className="exam-description">
                {exam.description || "Tidak ada deskripsi."}
              </p>
              <dl className="stat-grid">
                <div>
                  <dt>Jumlah soal</dt>
                  <dd>{exam.questionCount}</dd>
                </div>
                <div>
                  <dt>Total poin</dt>
                  <dd>{exam.maxScore}</dd>
                </div>
                <div>
                  <dt>Waktu</dt>
                  <dd>{formatDurationMinutes(exam.durationMinutes)}</dd>
                </div>
                <div>
                  <dt>Mapel</dt>
                  <dd>{exam.subjects.length}</dd>
                </div>
              </dl>
              <p className="muted small">
                Dibuat {formatDate(exam.createdAt)} · terakhir diperbarui{" "}
                {formatDate(exam.updatedAt)}
              </p>
            </div>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <h2>Mapel dalam ujian</h2>
            </div>
            <div className="panel-body">
              <table className="table table-compact">
                <thead>
                  <tr>
                    <th>Mapel</th>
                    <th>Soal</th>
                  </tr>
                </thead>
                <tbody>
                  {exam.subjects.map((subject) => (
                    <tr key={subject.id}>
                      <td>{subject.name}</td>
                      <td>{subject.questionCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <h2>Komposisi soal</h2>
            </div>
            <div className="panel-body">
              {typeRows.length === 0 ? (
                <EmptyState title="Belum ada soal">
                  Examiner belum menambahkan soal ke ujian ini.
                </EmptyState>
              ) : (
                <table className="table table-compact">
                  <thead>
                    <tr>
                      <th>Jenis</th>
                      <th>Jumlah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {typeRows.map((type) => (
                      <tr key={type.id}>
                        <td>{getTypeLabel(type.id)}</td>
                        <td>{exam.typeCounts[type.id as QuestionType]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>

        <aside className="exam-detail-side">
          <div className="side-card">
            <h2>Mulai</h2>
            {isOwner ? (
              <>
                <p className="small muted">
                  Kamu adalah pembuat ujian. Gunakan halaman kelola untuk
                  menambah soal, melihat hasil murid, atau membagikan tautan.
                </p>
                <Link
                  className="button button-primary button-block"
                  to={`/ujian/${exam.id}/kelola`}
                >
                  Buka halaman kelola
                </Link>
              </>
            ) : inProgress ? (
              <>
                <p className="small">
                  Kamu punya ujian yang belum selesai. Jawaban tersimpan di
                  server.
                </p>
                <Link
                  className="button button-primary button-block"
                  to={`/kerjakan/${inProgress.id}`}
                >
                  Lanjutkan
                </Link>
              </>
            ) : (
              <>
                <p className="small muted">
                  Waktu mulai dihitung saat tombol ditekan. Pastikan koneksi
                  stabil sebelum mengerjakan.
                </p>
                <button
                  type="button"
                  className="button button-primary button-block"
                  onClick={handleStart}
                  disabled={busy || exam.questionCount === 0}
                >
                  {busy ? "Menyiapkan…" : "Mulai sekarang"}
                </button>
              </>
            )}
            {lastGraded ? (
              <div className="last-result">
                <strong>
                  Hasil terakhir: {lastGraded.score}/{lastGraded.maxScore} (
                  {percentage(lastGraded.score || 0, lastGraded.maxScore)}%)
                </strong>
                <Link
                  className="button button-small button-block"
                  to={`/hasil/${lastGraded.id}`}
                >
                  Lihat hasil
                </Link>
              </div>
            ) : null}
          </div>

          <div className="side-card">
            <h2>Cara penilaian</h2>
            <ul className="small muted plain-list">
              <li>
                Pilihan ganda, PGK, menjodohkan, dan benar/salah dinilai
                otomatis dari kunci.
              </li>
              <li>
                Isian dan uraian dinilai DeepSeek berdasarkan jawaban acuan dan
                rubrik.
              </li>
              <li>
                Setiap soal mendapat skor dan umpan balik. Kunci serta
                pembahasan tampil setelah ujian dikirim.
              </li>
            </ul>
          </div>

          <div className="side-card">
            <h2>Bagikan</h2>
            <p className="small muted">
              Tautan ujian dapat dibuka oleh pengguna yang sudah masuk. ID
              examiner: <code>@{exam.ownerHandle}</code>.
            </p>
            <button
              type="button"
              className="button button-small button-block"
              onClick={() => {
                void navigator.clipboard?.writeText(window.location.href);
              }}
            >
              Salin tautan halaman
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
