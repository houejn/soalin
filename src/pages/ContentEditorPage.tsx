import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  createArticle,
  createPost,
  getArticle,
  getPost,
  listClusters,
  updateArticle,
  updatePost,
} from "../lib/db";
import {
  blockHasContent,
  contentSize,
  kindLabel,
  newBlock,
} from "../lib/content";
import { friendlyError, logError } from "../lib/errors";
import type {
  Article,
  ContentBlock,
  Post,
  PostKind,
  WritingCluster,
} from "../types";
import { ContentEditor } from "../components/ContentEditor";
import { InlineError, Loading, Notice } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";

export function ContentEditorPage() {
  const { postId, articleId } = useParams();
  const { profile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isArticle = location.pathname.startsWith("/admin/artikel");
  const editingId = isArticle ? articleId : postId;

  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [kind, setKind] = useState<PostKind>(
    params.get("kind") === "artikel" ? "artikel" : "ringkasan",
  );
  const [clusters, setClusters] = useState<WritingCluster[]>([]);
  const [clusterId, setClusterId] = useState(params.get("cluster") || "");
  const [published, setPublished] = useState(true);
  const [blocks, setBlocks] = useState<ContentBlock[]>([newBlock("text")]);
  const [existingPost, setExistingPost] = useState<Post | null>(null);
  const [existingArticle, setExistingArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(Boolean(editingId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile || isArticle) return;
    let active = true;
    listClusters(profile.uid)
      .then((items) => {
        if (active) setClusters(items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [profile, isArticle, editingId]);

  useEffect(() => {
    if (!profile || !editingId) return;
    let active = true;
    setLoading(true);
    setError("");
    const loader = isArticle ? getArticle(editingId) : getPost(editingId);
    loader
      .then((loaded) => {
        if (!active) return;
        if (!loaded) {
          setError("Tulisan tidak ditemukan.");
          return;
        }
        if (isArticle) {
          const article = loaded as Article;
          if (!profile.isAdmin) {
            setError("Hanya admin yang dapat mengedit artikel.");
            return;
          }
          setExistingArticle(article);
          setTitle(article.title);
          setExcerpt(article.excerpt);
          setBlocks(article.blocks.length ? article.blocks : [newBlock("text")]);
          setPublished(article.published);
        } else {
          const post = loaded as Post;
          if (post.authorUid !== profile.uid) {
            setError("Kamu bukan pemilik tulisan ini.");
            return;
          }
          setExistingPost(post);
          setTitle(post.title);
          setExcerpt(post.excerpt);
          setKind(post.kind === "artikel" ? "artikel" : "ringkasan");
          setClusterId(post.clusterId || "");
          setBlocks(post.blocks.length ? post.blocks : [newBlock("text")]);
          setPublished(post.published);
        }
      })
      .catch((loadError) => {
        logError("content-editor-load", loadError);
        if (active) setError(friendlyError(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editingId, isArticle, profile]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    setError("");
    if (contentSize(blocks) > 700_000) {
      setError("Konten terlalu besar. Kurangi gambar atau teks.");
      return;
    }
    if (!blocks.some(blockHasContent)) {
      setError("Tambahkan minimal satu isi blok.");
      return;
    }
    setBusy(true);
    try {
      const clusterName =
        clusters.find((cluster) => cluster.id === clusterId)?.name || "";
      const payload = {
        title,
        excerpt: excerpt.trim(),
        blocks,
        published,
      };
      if (isArticle) {
        if (!profile.isAdmin) throw new Error("Hanya admin yang dapat menulis artikel.");
        if (existingArticle) {
          await updateArticle(existingArticle, payload);
          navigate(published ? `/artikel/${existingArticle.id}` : "/admin");
        } else {
          const id = await createArticle(profile, payload);
          navigate(published ? `/artikel/${id}` : "/admin");
        }
      } else if (existingPost) {
        await updatePost(existingPost, { ...payload, clusterId, clusterName });
        navigate(`/t/${existingPost.id}`);
      } else {
        const id = await createPost(profile, {
          ...payload,
          kind,
          clusterId,
          clusterName,
        });
        navigate(`/t/${id}`);
      }
    } catch (saveError) {
      setError(friendlyError(saveError));
    } finally {
      setBusy(false);
    }
  }

  if (!profile) return <Loading />;
  if (isArticle && !profile.isAdmin) {
    return (
      <Notice kind="error" title="Halaman admin">
        Akun ini tidak memiliki akses admin.{" "}
        <Link to="/">Kembali ke beranda</Link>.
      </Notice>
    );
  }
  if (loading) return <Loading label="Memuat editor…" />;

  const pageTitle = isArticle
    ? existingArticle
      ? "Edit artikel"
      : "Artikel baru"
    : existingPost
      ? `Edit ${kindLabel(existingPost.kind)}`
      : kind === "artikel"
        ? "Artikel baru"
        : "Rangkuman baru";

  return (
    <div>
      <PageHeading
        title={pageTitle}
        subtitle={
          isArticle
            ? "Artikel publik untuk halaman depan dan CMS."
            : "Rangkuman atau artikel yang dapat dibagikan."
        }
        actions={
          <Link className="button" to={isArticle ? "/admin" : "/tulis"}>
            Batal
          </Link>
        }
      />
      {error ? <Notice kind="error">{error}</Notice> : null}

      <form className="editor-layout" onSubmit={handleSubmit}>
        <div className="editor-main">
          <div className="form-section">
            <label className="field">
              <span>Judul</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={140}
                required
                disabled={busy}
                placeholder={
                  isArticle
                    ? "Contoh: Pembaruan Soalin — Desember"
                    : "Contoh: Rangkuman Bab 3 — Pecahan"
                }
              />
            </label>
            <label className="field">
              <span>Ringkasan singkat</span>
              <textarea
                rows={2}
                value={excerpt}
                onChange={(event) => setExcerpt(event.target.value)}
                maxLength={300}
                disabled={busy}
                placeholder="Akan tampil di daftar dan halaman depan. Boleh dikosongkan."
              />
            </label>
            {!isArticle ? (
              <>
                <div className="choice-row compact">
                  <button
                    type="button"
                    className={`choice-card${kind === "ringkasan" ? " active" : ""}`}
                    onClick={() => setKind("ringkasan")}
                  >
                    <strong>Rangkuman</strong>
                  </button>
                  <button
                    type="button"
                    className={`choice-card${kind === "artikel" ? " active" : ""}`}
                    onClick={() => setKind("artikel")}
                  >
                    <strong>Artikel</strong>
                  </button>
                </div>
                <label className="field">
                  <span>Sesi</span>
                  <select
                    value={clusterId}
                    onChange={(event) => setClusterId(event.target.value)}
                  >
                    <option value="">Tanpa sesi</option>
                    {clusters.map((cluster) => (
                      <option value={cluster.id} key={cluster.id}>
                        {cluster.name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : null}
          </div>

          <div className="form-section">
            <div className="section-head">
              <h2>Konten</h2>
              <span className="muted small">
                {Math.round(contentSize(blocks) / 1024)} KB
              </span>
            </div>
            <ContentEditor blocks={blocks} onChange={setBlocks} />
          </div>

          <InlineError>{error}</InlineError>
          <div className="editor-savebar">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={published}
                onChange={(event) => setPublished(event.target.checked)}
                disabled={busy}
              />
              <span>Publikasikan</span>
            </label>
            <button className="button button-primary" type="submit" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
