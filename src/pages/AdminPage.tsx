import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  createCollection,
  deleteArticle,
  deleteCollection,
  listAllArticles,
  listAllExams,
  listCollections,
  setCollectionFeatured,
  setExamFeatured,
} from "../lib/db";
import { blocksPlainText } from "../lib/content";
import { formatDate, truncate } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Article, Collection, Exam } from "../types";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { PageHeading } from "../components/PageHeading";

export function AdminPage() {
  const { profile } = useAuth();
  const [articles, setArticles] = useState<Article[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectionTitle, setCollectionTitle] = useState("");
  const [selectedExamIds, setSelectedExamIds] = useState<string[]>([]);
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
      const [loadedArticles, loadedExams, loadedCollections] = await Promise.all([
        listAllArticles(),
        listAllExams(),
        listCollections(),
      ]);
      setArticles(loadedArticles);
      setExams(loadedExams);
      setCollections(loadedCollections);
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
      setNotice("Konten dihapus.");
      await load();
    } catch (deleteError) {
      setNotice(friendlyError(deleteError));
    } finally {
      setBusy(false);
    }
  }

  async function handleFeature(exam: Exam) {
    setBusy(true);
    setNotice("");
    try {
      await setExamFeatured(exam.id, !exam.featured);
      setNotice(
        exam.featured
          ? "Dilepas dari Temukan soal."
          : "Disematkan ke Temukan soal.",
      );
      await load();
    } catch (featureError) {
      setNotice(friendlyError(featureError));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCollection(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    setBusy(true);
    setNotice("");
    try {
      await createCollection(profile, {
        title: collectionTitle,
        description: "",
        examIds: selectedExamIds,
      });
      setCollectionTitle("");
      setSelectedExamIds([]);
      setNotice("Koleksi dibuat.");
      await load();
    } catch (collectionError) {
      setNotice(friendlyError(collectionError));
    } finally {
      setBusy(false);
    }
  }

  async function handlePinCollection(collection: Collection) {
    setBusy(true);
    setNotice("");
    try {
      await setCollectionFeatured(collection.id, !collection.featured);
      setNotice(
        collection.featured
          ? "Koleksi dilepas dari Temukan soal."
          : "Koleksi disematkan ke Temukan soal.",
      );
      await load();
    } catch (pinError) {
      setNotice(friendlyError(pinError));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCollection(collection: Collection) {
    setBusy(true);
    try {
      await deleteCollection(collection.id);
      setNotice("Koleksi dihapus.");
      await load();
    } catch (collectionError) {
      setNotice(friendlyError(collectionError));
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

  const articleItems = articles.filter((article) => article.kind === "artikel");
  const materialItems = articles.filter((article) => article.kind === "materi");

  return (
    <div>
      <PageHeading
        title="Admin"
        actions={
          <>
            <Link className="button" to="/buat-ujian">
              Soal baru
            </Link>
            <Link className="button" to="/admin/materi/baru">
              Materi baru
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
                <button
                  type="button"
                  className="button button-small"
                  onClick={() => void handleFeature(exam)}
                  disabled={busy}
                >
                  {exam.featured ? "Lepas" : "Sematkan"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="home-section">
        <div className="section-head">
          <h2>Koleksi soal</h2>
          <span className="muted small">{collections.length}</span>
        </div>
        <form className="collection-form" onSubmit={handleCreateCollection}>
          <input
            value={collectionTitle}
            onChange={(event) => setCollectionTitle(event.target.value)}
            placeholder="Judul koleksi"
            maxLength={100}
            disabled={busy}
            required
          />
          <div className="collection-checks">
            {exams.map((exam) => (
              <label key={exam.id} className="checkbox-row">
                <input
                  type="checkbox"
                  checked={selectedExamIds.includes(exam.id)}
                  onChange={(event) =>
                    setSelectedExamIds((current) =>
                      event.target.checked
                        ? [...current, exam.id]
                        : current.filter((id) => id !== exam.id),
                    )
                  }
                />
                <span>{exam.title}</span>
              </label>
            ))}
          </div>
          <button
            type="submit"
            className="button button-small"
            disabled={busy || !collectionTitle.trim() || selectedExamIds.length === 0}
          >
            Buat koleksi
          </button>
        </form>
        {collections.length > 0 ? (
          <div className="manage-list">
            {collections.map((collection) => (
              <div className="manage-row" key={collection.id}>
                <div>
                  <h3>
                    <Link to={`/koleksi/${collection.id}`}>
                      {collection.title}
                    </Link>
                  </h3>
                  <p className="muted small">
                    {collection.examIds.length} set soal ·{" "}
                    {collection.bySoalin
                      ? "By Soalin"
                      : `@${collection.ownerHandle}`}
                  </p>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => void handlePinCollection(collection)}
                    disabled={busy}
                  >
                    {collection.featured ? "Lepas" : "Sematkan"}
                  </button>
                  <button
                    type="button"
                    className="link-button danger-link"
                    onClick={() => void handleDeleteCollection(collection)}
                    disabled={busy}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <div className="section-head">
        <h2>Artikel</h2>
      </div>
      {articleItems.length === 0 ? (
        <p className="empty-line">Belum ada artikel.</p>
      ) : (
        <div className="manage-list">
          {articleItems.map((article) => (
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

      <div className="section-head admin-materials-head">
        <h2>Materi</h2>
      </div>
      {materialItems.length === 0 ? (
        <p className="empty-line">Belum ada materi.</p>
      ) : (
        <div className="manage-list">
          {materialItems.map((article) => (
            <article className="manage-row" key={article.id}>
              <div>
                <span className="small-label">
                  {article.category || "Materi"} ·{" "}
                  {article.published ? "Publik" : "Draf"}
                </span>
                <h3>
                  <Link to={`/admin/materi/${article.id}/edit`}>
                    {article.title}
                  </Link>
                </h3>
              </div>
              <div className="row-actions">
                {article.published ? (
                  <Link className="small" to={`/materi/${article.id}`}>
                    Lihat
                  </Link>
                ) : null}
                <button
                  type="button"
                  className="link-button danger-link"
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
        title="Hapus konten?"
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
