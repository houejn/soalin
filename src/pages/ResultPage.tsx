import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getAttempt, listAttemptReview } from "../lib/db";
import { friendlyError, logError } from "../lib/errors";
import {
  durationText,
  formatDate,
  formatDateTime,
  percentage,
  truncate,
} from "../lib/format";
import type { Attempt, ReviewItem } from "../types";
import { Breadcrumbs } from "../components/Breadcrumbs";
import {
  EmptyState,
  ErrorState,
  Loading,
  Notice,
} from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";
import { ReviewCard } from "../components/ReviewCard";

type Filter = "all" | "correct" | "partial" | "wrong" | "blank";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "correct", label: "Benar" },
  { id: "partial", label: "Sebagian" },
  { id: "wrong", label: "Salah" },
  { id: "blank", label: "Kosong" },
];

export function ResultPage() {
  const { attemptId = "" } = useParams();
  const { profile } = useAuth();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [subject, setSubject] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const loaded = await getAttempt(attemptId);
      if (
        loaded &&
        loaded.status === "graded" &&
        (loaded.review?.length || 0) === 0 &&
        (loaded.reviewCount || 0) > 0
      ) {
        loaded.review = await listAttemptReview(loaded.id);
      }
      setAttempt(loaded);
    } catch (loadError) {
      logError("result", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    void load();
  }, [load]);

  const indexedReview = useMemo(
    () =>
      (attempt?.review || []).map((item: ReviewItem, index: number) => ({
        item,
        index,
      })),
    [attempt],
  );

  const subjectNames = useMemo(
    () => [...new Set((attempt?.review || []).map((item) => item.subjectName))],
    [attempt],
  );

  const filtered = useMemo(() => {
    return indexedReview.filter(({ item }) => {
      if (filter !== "all" && item.status !== filter) return false;
      if (subject !== "all" && item.subjectName !== subject) return false;
      return true;
    });
  }, [indexedReview, filter, subject]);

  if (loading) return <Loading label="Memuat hasil…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!attempt) {
    return (
      <EmptyState title="Hasil tidak ditemukan">
        Mungkin percobaan ini sudah dihapus.
      </EmptyState>
    );
  }

  const isOwner = profile?.uid === attempt.examOwnerUid;
  const isStudent = profile?.uid === attempt.studentUid;

  if (attempt.status !== "graded") {
    return (
      <div>
        <PageHeading title={attempt.examTitle} subtitle="Belum dinilai" />
        <Notice kind="warning" title="Ujian masih berlangsung">
          Hasil belum tersedia.{" "}
          {isStudent ? (
            <Link to={`/kerjakan/${attempt.id}`}>Lanjutkan pengerjaan</Link>
          ) : (
            <Link to={`/ujian/${attempt.examId}/kelola`}>Kembali ke kelola</Link>
          )}
          .
        </Notice>
      </div>
    );
  }

  const pct = attempt.percentage ?? percentage(attempt.score || 0, attempt.maxScore);

  return (
    <div className="result-page">
      <Breadcrumbs
        items={[
          { label: "Beranda", to: "/" },
          { label: truncate(attempt.examTitle, 50), to: `/ujian/${attempt.examId}` },
          { label: "Hasil" },
        ]}
      />
      <PageHeading
        title="Hasil ujian"
        subtitle={
          <>
            {attempt.examTitle} · {attempt.examOwnerName}
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="button"
              onClick={() => window.print()}
            >
              Cetak
            </button>
            {isStudent ? (
              <Link className="button" to={`/ujian/${attempt.examId}`}>
                Kerjakan ulang
              </Link>
            ) : null}
            {isOwner ? (
              <Link
                className="button"
                to={`/ujian/${attempt.examId}/kelola`}
              >
                Halaman kelola
              </Link>
            ) : null}
          </>
        }
      />

      <div className="score-panel panel">
        <div className="score-hero">
          <div className="score-number">{pct}%</div>
          <div>
            <div className="score-fraction">
              {attempt.score} / {attempt.maxScore} poin
            </div>
            <p className="muted">
              {attempt.studentName}{" "}
              <span>
                (@{attempt.studentHandle})
              </span>{" "}
              · dinilai {formatDateTime(attempt.gradedAt)}
            </p>
            <p className="score-feedback">{attempt.overallFeedback}</p>
          </div>
        </div>
        <div className="score-counts">
          <div>
            <strong>{attempt.correctCount || 0}</strong>
            <span>benar</span>
          </div>
          <div>
            <strong>{attempt.partialCount || 0}</strong>
            <span>sebagian</span>
          </div>
          <div>
            <strong>{attempt.wrongCount || 0}</strong>
            <span>salah</span>
          </div>
          <div>
            <strong>{attempt.blankCount || 0}</strong>
            <span>kosong</span>
          </div>
          <div>
            <strong>{durationText(attempt.durationSeconds || 0)}</strong>
            <span>waktu</span>
          </div>
        </div>
        {attempt.gradingNote ? (
          <div className="score-note">
            <Notice kind="info">{attempt.gradingNote}</Notice>
          </div>
        ) : null}
      </div>

      <section className="panel">
        <div className="panel-heading">
          <h2>Nilai per mapel</h2>
          <span className="panel-hint">
            {attempt.aiUsed
              ? `Dinilai dengan ${attempt.model || "DeepSeek"}`
              : "Penilaian otomatis"}
          </span>
        </div>
        <div className="panel-body">
          <table className="table table-compact">
            <thead>
              <tr>
                <th>Mapel</th>
                <th>Soal</th>
                <th>Skor</th>
                <th>Persentase</th>
              </tr>
            </thead>
            <tbody>
              {(attempt.subjectScores || []).map((item) => (
                <tr key={item.subjectId}>
                  <td>{item.subjectName}</td>
                  <td>{item.questionCount}</td>
                  <td>
                    {item.score}/{item.maxScore}
                  </td>
                  <td>{item.percentage}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel review-panel">
        <div className="panel-heading">
          <h2>Pembahasan seluruh soal</h2>
          <span className="panel-hint">
            {filtered.length} dari {indexedReview.length} soal
          </span>
        </div>
        <div className="panel-body">
          <div className="review-filters">
            <div className="filter-group" role="group" aria-label="Filter status">
              {FILTERS.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={filter === item.id ? "active" : ""}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <label className="field field-inline">
              <span>Mapel</span>
              <select
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
              >
                <option value="all">Semua mapel</option>
                {subjectNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {filtered.length === 0 ? (
            <EmptyState title="Tidak ada soal pada filter ini" />
          ) : (
            <div className="review-list">
              {filtered.map(({ item, index }) => (
                <ReviewCard key={item.id} item={item} index={index} />
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="result-footer-actions">
        <Link className="button" to="/">
          Kembali ke beranda
        </Link>
        {isOwner ? (
          <Link
            className="button"
            to={`/u/${attempt.studentHandle}`}
          >
            Profil murid
          </Link>
        ) : null}
        {isStudent ? (
          <Link className="button button-primary" to={`/ujian/${attempt.examId}`}>
            Kerjakan ulang
          </Link>
        ) : null}
      </div>

      <div className="print-meta">
        <p>
          Dicetak dari Soalin · {attempt.examTitle} · {formatDate(attempt.gradedAt)}
        </p>
      </div>
    </div>
  );
}
