import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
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
  kindLabel,
  newBlock,
} from "../lib/content";
import { friendlyError, logError } from "../lib/errors";
import type { Article, ContentBlock, Post, PostKind } from "../types";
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
    params.get("kind") === "buku"
      ? "buku"
      : params.get("kind") === "artikel"
        ? "artikel"
        : "ringkasan",
  );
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
          setKind(post.kind);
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
        await updatePost(existingPost, payload);
        navigate(published ? `/t/${existingPost.id}` : "/tulis");
      } else {
        const id = await createPost(profile, { ...payload, kind });
        navigate(published ? `/t/${id}` : "/tulis");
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
      : kind === "buku"
        ? "Buku baru"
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
            : "Rangkuman atau buku materi yang dapat dibagikan."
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
              <div className="choice-row">
                <button
                  type="button"
                  className={`choice-card${kind === "ringkasan" ? " active" : ""}`}
                  onClick={() => setKind("ringkasan")}
                >
                  <strong>Rangkuman</strong>
                  <span>Ringkas satu topik atau kumpulan soal.</span>
                </button>
                <button
                  type="button"
                  className={`choice-card${kind === "buku" ? " active" : ""}`}
                  onClick={() => setKind("buku")}
                >
                  <strong>Buku</strong>
                  <span>Materi panjang dengan bab dan subjudul.</span>
                </button>
                <button
                  type="button"
                  className={`choice-card${kind === "artikel" ? " active" : ""}`}
                  onClick={() => setKind("artikel")}
                >
                  <strong>Artikel</strong>
                  <span>Catatan atau tulisan lepas.</span>
                </button>
              </div>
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

        <aside className="editor-help">
          <h2>Bantuan konten</h2>
          <p className="small muted">
            Blok teks mendukung LaTeX <code>$...$</code> dan{" "}
            <code>$$...$$</code>, serta teks Arab dengan arah otomatis.
          </p>
          <ul className="plain-list small">
            <li>Gambar: URL atau unggah gambar kecil (&lt; 180 KB).</li>
            <li>Tabel: baris pertama header, pisahkan kolom dengan <code>|</code>.</li>
            <li>YouTube: tempel URL video.</li>
            <li>PDF: tempel URL dokumen.</li>
            <li>Konten publik dapat dibagikan dan dicetak.</li>
          </ul>
          <Link className="button button-small" to="/format-soal">
            Format soal
          </Link>
        </aside>
      </form>
    </div>
  );
}
