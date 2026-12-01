import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { deleteArticle, listAllArticles } from "../lib/db";
import { blocksPlainText } from "../lib/content";
import { formatDate, truncate } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Article } from "../types";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { PageHeading } from "../components/PageHeading";

export function AdminPage() {
  const { profile } = useAuth();
  const [articles, setArticles] = useState<Article[]>([]);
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
      setArticles(await listAllArticles());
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
        title="Admin &amp; artikel"
        subtitle="Tulis pengumuman atau catatan perkembangan platform."
        actions={
          <Link className="button button-primary" to="/admin/artikel/baru">
            Artikel baru
          </Link>
        }
      />

      {notice ? <Notice kind="success">{notice}</Notice> : null}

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
