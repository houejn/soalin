import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  createCluster,
  deletePost,
  listClusters,
  listUserPosts,
} from "../lib/db";
import { blocksPlainText, kindLabel } from "../lib/content";
import { formatDate, truncate } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Post, WritingCluster } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { PageHeading } from "../components/PageHeading";

export function MyContentPage() {
  const { profile } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [clusters, setClusters] = useState<WritingCluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Post | null>(null);
  const [busy, setBusy] = useState(false);
  const [clusterName, setClusterName] = useState("");

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      const [loadedPosts, loadedClusters] = await Promise.all([
        listUserPosts(profile.uid),
        listClusters(profile.uid),
      ]);
      setPosts(loadedPosts);
      setClusters(loadedClusters);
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

  async function handleCreateCluster(event: FormEvent) {
    event.preventDefault();
    if (!profile || !clusterName.trim()) return;
    setBusy(true);
    setNotice("");
    try {
      await createCluster(profile, clusterName);
      setClusterName("");
      setNotice("Sesi dibuat.");
      await load();
    } catch (clusterError) {
      setNotice(friendlyError(clusterError));
    } finally {
      setBusy(false);
    }
  }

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

  const knownIds = new Set(clusters.map((cluster) => cluster.id));
  const ungrouped = posts.filter(
    (post) => !post.clusterId || !knownIds.has(post.clusterId),
  );

  function rows(items: Post[]) {
    return (
      <div className="manage-list">
        {items.map((post) => (
          <article className="manage-row" key={post.id}>
            <div>
              <span className="small-label">
                {kindLabel(post.kind)} · {post.published ? "Publik" : "Draf"}
                {post.clusterName ? ` · ${post.clusterName}` : ""}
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
              <Link className="small" to={`/tulis/${post.id}/edit`}>
                Edit
              </Link>
              {post.published ? (
                <Link className="small" to={`/t/${post.id}`}>
                  Lihat
                </Link>
              ) : null}
              <button
                type="button"
                className="link-button danger-link"
                onClick={() => setDeleteTarget(post)}
              >
                Hapus
              </button>
            </div>
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="content-page">
      <PageHeading
        title="Tulisan"
        actions={
          <>
            <Link className="button button-primary" to="/tulis/baru?kind=ringkasan">
              Rangkuman
            </Link>
            <Link className="button" to="/tulis/baru?kind=artikel">
              Artikel
            </Link>
          </>
        }
      />

      {notice ? <p className="form-success">{notice}</p> : null}

      <section className="cluster-section">
        <div className="section-head">
          <h2>Sesi</h2>
          <span className="muted small">{posts.length} tulisan</span>
        </div>
        <form className="cluster-create" onSubmit={handleCreateCluster}>
          <input
            value={clusterName}
            onChange={(event) => setClusterName(event.target.value)}
            placeholder="Nama sesi baru…"
            maxLength={60}
            disabled={busy}
            aria-label="Nama sesi baru"
          />
          <button
            type="submit"
            className="button button-small"
            disabled={busy || clusterName.trim().length < 2}
          >
            Buat sesi
          </button>
        </form>
        {clusters.length > 0 ? (
          <div className="cluster-list">
            {clusters.map((cluster) => {
              const count = posts.filter(
                (post) => post.clusterId === cluster.id,
              ).length;
              return (
                <div className="cluster-row" key={cluster.id}>
                  <div>
                    <strong>{cluster.name}</strong>
                    <span className="muted small">{count} tulisan</span>
                  </div>
                  <Link
                    className="small"
                    to={`/tulis/baru?kind=ringkasan&cluster=${cluster.id}`}
                  >
                    Tambah
                  </Link>
                </div>
              );
            })}
          </div>
        ) : null}
      </section>

      {posts.length === 0 ? (
        <EmptyState title="Belum ada tulisan" />
      ) : (
        <>
          {clusters.map((cluster) => {
            const items = posts.filter(
              (post) => post.clusterId === cluster.id,
            );
            if (items.length === 0) return null;
            return (
              <section className="content-group" key={cluster.id}>
                <div className="section-head">
                  <h2>{cluster.name}</h2>
                  <span className="muted small">{items.length}</span>
                </div>
                {rows(items)}
              </section>
            );
          })}
          {ungrouped.length > 0 ? (
            <section className="content-group">
              <div className="section-head">
                <h2>{clusters.length > 0 ? "Tanpa sesi" : "Semua tulisan"}</h2>
              </div>
              {rows(ungrouped)}
            </section>
          ) : null}
        </>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        title="Hapus tulisan?"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <button
              className="button"
              type="button"
              onClick={() => setDeleteTarget(null)}
            >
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
