import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getAttempt, listAttemptReview } from "../lib/db";
import { downloadElementPdf } from "../lib/pdf";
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
import { PrintIcon } from "../components/Icons";
import { LoadingOverlay } from "../components/LoadingOverlay";
import { ReviewCard } from "../components/ReviewCard";
import { Toast } from "../components/Toast";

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
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [toast, setToast] = useState("");
  const resultRef = useRef<HTMLDivElement | null>(null);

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

  const filtered = useMemo(() => {
    return indexedReview.filter(
      ({ item }) => filter === "all" || item.status === filter,
    );
  }, [indexedReview, filter]);

  if (loading) return <Loading label="Memuat hasil…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!attempt) {
    return (
      <EmptyState title="Hasil tidak ditemukan">
        Mungkin percobaan ini sudah dihapus.
      </EmptyState>
    );
  }

  async function handlePdf() {
    if (!attempt || !resultRef.current || pdfBusy) return;
    setPdfBusy(true);
    try {
      await downloadElementPdf(
        resultRef.current,
        `hasil-${attempt.examTitle.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}`,
      );
      setToast("PDF disimpan.");
    } catch (pdfError) {
      logError("result-pdf", pdfError);
      setToast("PDF belum dapat dibuat.");
    } finally {
      setPdfBusy(false);
    }
  }

  if (attempt.status !== "graded") {
    return (
      <div>
        <h1 className="page-title">{attempt.examTitle}</h1>
        <Notice kind="warning" title="Belum dinilai">
          <Link to={`/kerjakan/${attempt.id}`}>Lanjutkan pengerjaan</Link>
        </Notice>
      </div>
    );
  }

  const pct = attempt.percentage ?? percentage(attempt.score || 0, attempt.maxScore);

  return (
    <div className="result-page" ref={resultRef}>
      <Breadcrumbs
        items={[
          { label: "Beranda", to: "/" },
          { label: truncate(attempt.examTitle, 50), to: `/ujian/${attempt.examId}` },
          { label: "Hasil" },
        ]}
      />
      <header className="result-hero">
        <div>
          <p className="eyebrow">Hasil soal</p>
          <h1>{attempt.examTitle}</h1>
          <p className="muted">
            {attempt.studentName} · {formatDateTime(attempt.gradedAt)}
          </p>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={() => void handlePdf()}
          aria-label="Unduh PDF"
          title="Unduh PDF"
          disabled={pdfBusy}
        >
          <PrintIcon size={18} />
        </button>
      </header>

      <div className="score-panel panel">
        <div className="score-hero">
          <div className="score-number">{pct}%</div>
          <div>
            <div className="score-fraction">
              {attempt.score} / {attempt.maxScore} poin
            </div>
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
        <Link className="button" to={`/ujian/${attempt.examId}`}>
          Kerjakan ulang
        </Link>
        <Link className="small" to="/">
          Kembali ke beranda
        </Link>
      </div>

      <div className="print-meta">
        <p>
          Diunduh dari Soalin · {attempt.examTitle} ·{" "}
          {formatDate(attempt.gradedAt)}
        </p>
      </div>
      <LoadingOverlay open={pdfBusy} label="Menyiapkan PDF…" />
      <Toast message={toast} onClose={() => setToast("")} />
    </div>
  );
}
