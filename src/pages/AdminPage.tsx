import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  deleteArticle,
  listAllArticles,
  listAllExams,
  setExamFeatured,
} from "../lib/db";
import { blocksPlainText } from "../lib/content";
import { formatDate, truncate } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Article, Exam, ExamBankType } from "../types";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { PageHeading } from "../components/PageHeading";

export function AdminPage() {
  const { profile } = useAuth();
  const [articles, setArticles] = useState<Article[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Article | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!profile?.isAdmin) return;
    setLoading(true);
    setError("");
    try {
      const [loadedArticles, loadedExams] = await Promise.all([
        listAllArticles(),
        listAllExams(),
      ]);
      setArticles(loadedArticles);
      setExams(loadedExams);
    } catch (loadError) {
      logError("admin", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteArticle(deleteTarget.id);
      setDeleteTarget(null);
      setNotice("Artikel dihapus.");
      await load();
    } catch (deleteError) {
      setNotice(friendlyError(deleteError));
    } finally {
      setBusy(false);
    }
  }

  async function handleFeature(
    exam: Exam,
    featured: boolean,
    bankType: ExamBankType,
  ) {
    if (bankType === "single" && exam.questionCount !== 1) {
      setNotice("Tipe Soal hanya untuk satu soal.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      await setExamFeatured(exam.id, { featured, bankType });
      setNotice(featured ? "Disematkan ke Temukan soal." : "Dilepas dari Temukan soal.");
      await load();
    } catch (featureError) {
      setNotice(friendlyError(featureError));
    } finally {
      setBusy(false);
    }
  }

  if (!profile) return <Loading />;
  if (!profile.isAdmin) {
    return (
      <Notice kind="error" title="Halaman admin">
        Akun ini tidak memiliki akses admin.
      </Notice>
    );
  }
  if (loading) return <Loading label="Memuat CMS…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div>
      <PageHeading
        title="Admin"
        actions={
          <>
            <Link className="button" to="/buat-ujian">
              Soal baru
            </Link>
            <Link className="button button-primary" to="/admin/artikel/baru">
              Artikel baru
            </Link>
          </>
        }
      />

      {notice ? <p className="form-success">{notice}</p> : null}

      <section className="home-section">
        <div className="section-head">
          <h2>Temukan soal</h2>
          <span className="muted small">{exams.filter((exam) => exam.featured).length} disematkan</span>
        </div>
        {exams.length === 0 ? (
          <p className="empty-line">Belum ada soal.</p>
        ) : (
          <div className="admin-exam-list">
            {exams.map((exam) => (
              <div className="admin-exam-row" key={exam.id}>
                <div>
                  <Link to={`/ujian/${exam.id}`}>{exam.title}</Link>
                  <span className="muted small">
                    {exam.ownerName} · {exam.questionCount} soal
                  </span>
                </div>
                <select
                  value={exam.bankType}
                  onChange={(event) =>
                    void handleFeature(
                      exam,
                      exam.featured,
                      event.target.value as ExamBankType,
                    )
                  }
                  disabled={busy}
                  aria-label="Jenis koleksi"
                >
                  <option value="playlist">Koleksi</option>
                  <option value="single">Soal</option>
                </select>
                <button
                  type="button"
                  className="button button-small"
                  onClick={() =>
                    void handleFeature(
                      exam,
                      !exam.featured,
                      exam.bankType,
                    )
                  }
                  disabled={busy}
                >
                  {exam.featured ? "Lepas" : "Sematkan"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {articles.length === 0 ? (
        <EmptyState title="Belum ada artikel">
          Artikel yang dipublikasikan akan tampil di halaman depan.
        </EmptyState>
      ) : (
        <div className="manage-list">
          {articles.map((article) => (
            <article className="manage-row" key={article.id}>
              <div>
                <span className="small-label">
                  {article.published ? "Publik" : "Draf"} ·{" "}
                  {formatDate(article.createdAt)}
                </span>
                <h3>
                  {article.published ? (
                    <Link to={`/artikel/${article.id}`}>{article.title}</Link>
                  ) : (
                    article.title
                  )}
                </h3>
                <p className="muted small">
                  {truncate(
                    article.excerpt ||
                      blocksPlainText(article.blocks) ||
                      "Tanpa ringkasan.",
                    180,
                  )}
                </p>
              </div>
              <div className="row-actions">
                <Link
                  className="button button-small"
                  to={`/admin/artikel/${article.id}/edit`}
                >
                  Edit
                </Link>
                {article.published ? (
                  <Link className="button button-small" to={`/artikel/${article.id}`}>
                    Lihat
                  </Link>
                ) : null}
                <button
                  type="button"
                  className="button button-quiet button-small danger-link"
                  onClick={() => setDeleteTarget(article)}
                >
                  Hapus
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        title="Hapus artikel?"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <button type="button" className="button" onClick={() => setDeleteTarget(null)}>
              Batal
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={handleDelete}
              disabled={busy}
            >
              Hapus
            </button>
          </>
        }
      >
        <p>{deleteTarget?.title}</p>
      </Modal>
    </div>
  );
}
