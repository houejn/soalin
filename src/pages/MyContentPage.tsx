import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { deletePost, listUserPosts } from "../lib/db";
import { blocksPlainText, kindLabel } from "../lib/content";
import { formatDate, truncate } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Post } from "../types";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { PageHeading } from "../components/PageHeading";

export function MyContentPage() {
  const { profile } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Post | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      setPosts(await listUserPosts(profile.uid));
    } catch (loadError) {
      logError("my-content", loadError);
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
      await deletePost(deleteTarget.id);
      setDeleteTarget(null);
      setNotice("Tulisan dihapus.");
      await load();
    } catch (deleteError) {
      setNotice(friendlyError(deleteError));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading label="Memuat tulisan…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!profile) return null;

  return (
    <div>
      <PageHeading
        title="Tulis"
        subtitle="Rangkuman soal dan buku materi. Bisa dibagikan atau dicetak."
        actions={
          <>
            <Link className="button button-primary" to="/tulis/baru?kind=ringkasan">
              Rangkuman baru
            </Link>
            <Link className="button" to="/tulis/baru?kind=buku">
              Buku baru
            </Link>
            <Link className="button" to="/tulis/baru?kind=artikel">
              Artikel baru
            </Link>
          </>
        }
      />

      {notice ? <Notice kind="success">{notice}</Notice> : null}

      {posts.length === 0 ? (
        <EmptyState title="Belum ada tulisan">
          Buat rangkuman dengan teks, gambar, tabel, LaTeX, YouTube, atau PDF.
        </EmptyState>
      ) : (
        <div className="manage-list">
          {posts.map((post) => (
            <article className="manage-row" key={post.id}>
              <div>
                <span className="small-label">
                  {kindLabel(post.kind)} · {post.published ? "Publik" : "Draf"}
                </span>
                <h3>
                  {post.published ? (
                    <Link to={`/t/${post.id}`}>{post.title}</Link>
                  ) : (
                    post.title
                  )}
                </h3>
                <p className="muted small">
                  {truncate(
                    post.excerpt ||
                      blocksPlainText(post.blocks) ||
                      "Tanpa ringkasan.",
                    160,
                  )}
                </p>
                <p className="muted small">{formatDate(post.createdAt)}</p>
              </div>
              <div className="row-actions">
                <Link className="button button-small" to={`/tulis/${post.id}/edit`}>
                  Edit
                </Link>
                {post.published ? (
                  <Link className="button button-small" to={`/t/${post.id}`}>
                    Lihat
                  </Link>
                ) : null}
                <button
                  type="button"
                  className="button button-small button-quiet danger-link"
                  onClick={() => setDeleteTarget(post)}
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
        title="Hapus tulisan?"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <button className="button" type="button" onClick={() => setDeleteTarget(null)}>
              Batal
            </button>
            <button
              className="button button-danger"
              type="button"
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
