import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getArticle, getPost } from "../lib/db";
import { kindLabel } from "../lib/content";
import { formatDate } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import { shareLink } from "../lib/share";
import type { Article, Post } from "../types";
import { ContentBlocks } from "../components/ContentBlocks";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
import { Layout } from "../components/Layout";
import { PageHeading } from "../components/PageHeading";
import { PublicFooter, PublicHeader } from "../components/PublicHeader";

export function ContentViewPage({ mode }: { mode: "post" | "article" }) {
  const params = useParams();
  const id = (mode === "post" ? params.postId : params.articleId) || "";
  const { profile, status } = useAuth();
  const [post, setPost] = useState<Post | null>(null);
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [shareMessage, setShareMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (mode === "post") setPost(await getPost(id));
      else setArticle(await getArticle(id));
    } catch (loadError) {
      logError("content-view", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [id, mode]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleShare(title: string) {
    const result = await shareLink({ title, url: window.location.href });
    setShareMessage(
      result === "shared"
        ? "Dibagikan."
        : result === "copied"
          ? "Tautan disalin."
          : "Browser tidak mendukung berbagi otomatis.",
    );
  }

  if (loading) return <Loading label="Memuat tulisan…" />;
  if (error) {
    return (
      <div className="public-page">
        <PublicHeader />
        <main className="container page">
          <ErrorState message={error} onRetry={() => void load()} />
        </main>
        <PublicFooter />
      </div>
    );
  }

  const item = mode === "post" ? post : article;
  if (!item) {
    return (
      <div className="public-page">
        <PublicHeader />
        <main className="container page">
          <EmptyState title="Tulisan tidak ditemukan" />
        </main>
        <PublicFooter />
      </div>
    );
  }

  if (!item.published && profile?.uid !== item.authorUid && !profile?.isAdmin) {
    return (
      <div className="public-page">
        <PublicHeader />
        <main className="container page">
          <EmptyState title="Tulisan ini belum dipublikasikan" />
        </main>
        <PublicFooter />
      </div>
    );
  }

  const isOwner = profile?.uid === item.authorUid;
  const canEdit = mode === "post" ? isOwner : isOwner || Boolean(profile?.isAdmin);
  const editTo =
    mode === "post" ? `/tulis/${item.id}/edit` : `/admin/artikel/${item.id}/edit`;

  const body = (
    <article className="reader">
      <PageHeading
        title={item.title}
        subtitle={
          <>
            {mode === "post" ? kindLabel((post as Post).kind) : "Artikel"} ·{" "}
            {item.authorName} · {formatDate(item.createdAt)}
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="button"
              onClick={() => void handleShare(item.title)}
            >
              Bagikan
            </button>
            <button
              type="button"
              className="button"
              onClick={() => window.print()}
            >
              Cetak PDF
            </button>
            {canEdit ? (
              <Link className="button" to={editTo}>
                Edit
              </Link>
            ) : null}
          </>
        }
      />
      {shareMessage ? <Notice kind="info">{shareMessage}</Notice> : null}
      {item.excerpt ? <p className="reader-excerpt">{item.excerpt}</p> : null}
      <ContentBlocks blocks={item.blocks} />
      <footer className="reader-footer">
        <span className="muted small">
          Ditulis oleh {item.authorName} (@{item.authorHandle})
        </span>
        <Link className="button button-small" to={`/u/${item.authorHandle}`}>
          Profil penulis
        </Link>
      </footer>
    </article>
  );

  if (status === "ready") {
    return <Layout>{body}</Layout>;
  }
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="container page">{body}</main>
      <PublicFooter />
    </div>
  );
}
