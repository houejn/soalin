import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  createArticle,
  createPost,
  getArticle,
  getPost,
  updateArticle,
  updatePost,
} from "../lib/db";
import {
  blockHasContent,
  contentSize,
  newBlock,
} from "../lib/content";
import { friendlyError, logError } from "../lib/errors";
import type { Article, ContentBlock, Post } from "../types";
import { ContentEditor } from "../components/ContentEditor";
import { InlineError, Loading, Notice } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";

export function ContentEditorPage() {
  const { postId, articleId, materialId } = useParams();
  const { profile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isArticle = location.pathname.startsWith("/admin/artikel");
  const isMaterial = location.pathname.startsWith("/admin/materi");
  const isCms = isArticle || isMaterial;
  const editingId = isCms ? articleId || materialId : postId;

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [published, setPublished] = useState(true);
  const [blocks, setBlocks] = useState<ContentBlock[]>([newBlock("text")]);
  const [existingPost, setExistingPost] = useState<Post | null>(null);
  const [existingArticle, setExistingArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(Boolean(editingId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile || !editingId) return;
    let active = true;
    setLoading(true);
    setError("");
    const loader = isCms ? getArticle(editingId) : getPost(editingId);
    loader
      .then((loaded) => {
        if (!active) return;
        if (!loaded) {
          setError("Catatan tidak ditemukan.");
          return;
        }
        if (isCms) {
          const article = loaded as Article;
          if (!profile.isAdmin) {
            setError("Hanya admin yang dapat mengedit halaman ini.");
            return;
          }
          if ((isMaterial ? "materi" : "artikel") !== article.kind) {
            setError("Jenis konten tidak cocok.");
            return;
          }
          setExistingArticle(article);
          setTitle(article.title);
          setCategory(article.category);
          setExcerpt(article.excerpt);
          setBlocks(article.blocks.length ? article.blocks : [newBlock("text")]);
          setPublished(article.published);
        } else {
          const post = loaded as Post;
          if (post.authorUid !== profile.uid) {
            setError("Kamu bukan pemilik catatan ini.");
            return;
          }
          setExistingPost(post);
          setTitle(post.title);
          setExcerpt(post.excerpt);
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
  }, [editingId, isCms, isMaterial, profile]);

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
      const payload = {
        title,
        excerpt: excerpt.trim(),
        blocks,
        published,
      };
      if (isCms) {
        if (!profile.isAdmin) throw new Error("Hanya admin yang dapat menulis halaman ini.");
        const cmsPayload = {
          ...payload,
          kind: (isMaterial ? "materi" : "artikel") as "materi" | "artikel",
          category,
        };
        if (existingArticle) {
          await updateArticle(existingArticle, cmsPayload);
          navigate(
            published
              ? isMaterial
                ? `/materi/${existingArticle.id}`
                : `/artikel/${existingArticle.id}`
              : "/admin",
          );
        } else {
          const id = await createArticle(profile, cmsPayload);
          navigate(
            published
              ? isMaterial
                ? `/materi/${id}`
                : `/artikel/${id}`
              : "/admin",
          );
        }
      } else if (existingPost) {
        await updatePost(existingPost, payload);
        navigate(`/t/${existingPost.id}`);
      } else {
        const id = await createPost(profile, { ...payload, kind: "catatan" });
        navigate(`/t/${id}`);
      }
    } catch (saveError) {
      setError(friendlyError(saveError));
    } finally {
      setBusy(false);
    }
  }

  if (!profile) return <Loading />;
  if (isCms && !profile.isAdmin) {
    return (
      <Notice kind="error" title="Halaman admin">
        Akun ini tidak memiliki akses admin.{" "}
        <Link to="/">Kembali ke beranda</Link>.
      </Notice>
    );
  }
  if (loading) return <Loading label="Memuat editor…" />;

  const pageTitle = isMaterial
    ? existingArticle
      ? "Edit materi"
      : "Materi baru"
    : isArticle
      ? existingArticle
        ? "Edit artikel"
        : "Artikel baru"
      : existingPost
        ? "Edit catatan"
        : "Catatan baru";

  return (
    <div className="content-editor-page">
      <PageHeading
        title={pageTitle}
        actions={
          <Link className="button" to={isCms ? "/admin" : "/tulis"}>
            Batal
          </Link>
        }
      />
      {error ? <Notice kind="error">{error}</Notice> : null}

      <form className="editor-layout" onSubmit={handleSubmit}>
        <div className="editor-main">
          <label className="field">
            <span>Judul</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={140}
              required
              disabled={busy}
              placeholder="Judul catatan"
            />
          </label>

          {isMaterial ? (
            <label className="field">
              <span>Kategori materi</span>
              <input
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                maxLength={60}
                disabled={busy}
                placeholder="Contoh: Matematika"
              />
            </label>
          ) : null}

          <label className="field">
            <span>Ringkasan (opsional)</span>
            <textarea
              rows={2}
              value={excerpt}
              onChange={(event) => setExcerpt(event.target.value)}
              maxLength={300}
              disabled={busy}
              placeholder="Ringkasan singkat."
            />
          </label>

          <div className="section-head editor-content-head">
            <span className="small muted">Markdown, LaTeX, gambar, video</span>
          </div>
          <ContentEditor blocks={blocks} onChange={setBlocks} />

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
