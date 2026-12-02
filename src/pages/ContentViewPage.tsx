import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getArticle, getPost } from "../lib/db";
import { formatDate } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import { downloadElementPdf } from "../lib/pdf";
import { shareLink } from "../lib/share";
import type { Article, Post } from "../types";
import { ContentBlocks } from "../components/ContentBlocks";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { EditIcon, PrintIcon, ShareIcon } from "../components/Icons";
import { Layout } from "../components/Layout";
import { LoadingOverlay } from "../components/LoadingOverlay";
import { PageHeading } from "../components/PageHeading";
import { PublicHeader } from "../components/PublicHeader";
import { Toast } from "../components/Toast";

export function ContentViewPage({
  mode,
}: {
  mode: "post" | "article" | "material";
}) {
  const params = useParams();
  const id =
    (mode === "post"
      ? params.postId
      : mode === "material"
        ? params.materialId
        : params.articleId) || "";
  const { profile, status } = useAuth();
  const [post, setPost] = useState<Post | null>(null);
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const readerRef = useRef<HTMLElement | null>(null);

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
    setToast(
      result === "shared"
        ? "Dibagikan."
        : result === "copied"
          ? "Tautan disalin."
          : "Browser tidak mendukung berbagi otomatis.",
    );
  }

  async function handlePdf(title: string) {
    if (!readerRef.current || pdfBusy) return;
    setPdfBusy(true);
    try {
      await downloadElementPdf(readerRef.current, title);
      setToast("PDF disimpan.");
    } catch (pdfError) {
      logError("content-pdf", pdfError);
      setToast("PDF belum dapat dibuat.");
    } finally {
      setPdfBusy(false);
    }
  }

  if (loading) return <Loading label="Memuat catatan…" />;
  if (error) {
    return (
      <div className="public-page">
        <PublicHeader />
        <main className="container page">
          <ErrorState message={error} onRetry={() => void load()} />
        </main>
      </div>
    );
  }

  const item = mode === "post" ? post : article;
  if (!item) {
    return (
      <div className="public-page">
        <PublicHeader />
        <main className="container page">
          <EmptyState title="Catatan tidak ditemukan" />
        </main>
      </div>
    );
  }

  if (!item.published && profile?.uid !== item.authorUid && !profile?.isAdmin) {
    return (
      <div className="public-page">
        <PublicHeader />
        <main className="container page">
          <EmptyState title="Catatan ini belum dipublikasikan" />
        </main>
      </div>
    );
  }

  const isOwner = profile?.uid === item.authorUid;
  const canEdit = mode === "post" ? isOwner : isOwner || Boolean(profile?.isAdmin);
  const editTo =
    mode === "post"
      ? `/tulis/${item.id}/edit`
      : mode === "material"
        ? `/admin/materi/${item.id}/edit`
        : `/admin/artikel/${item.id}/edit`;
  const label =
    mode === "post" ? "Catatan" : mode === "material" ? "Materi" : "Artikel";

  const body = (
    <article className="reader" ref={readerRef}>
      <PageHeading
        title={item.title}
        subtitle={
          <>
            {label} ·{" "}
            <Link to={`/u/${item.authorHandle}`}>{item.authorName}</Link> ·{" "}
            {formatDate(item.createdAt)}
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="icon-button"
              onClick={() => void handleShare(item.title)}
              aria-label="Bagikan"
              title="Bagikan"
            >
              <ShareIcon size={18} />
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={() => void handlePdf(item.title)}
              aria-label="Unduh PDF"
              title="Unduh PDF"
              disabled={pdfBusy}
            >
              <PrintIcon size={18} />
            </button>
            {canEdit ? (
              <Link className="icon-button" to={editTo} aria-label="Edit" title="Edit">
                <EditIcon size={18} />
              </Link>
            ) : null}
          </>
        }
      />
      {item.excerpt ? <p className="reader-excerpt">{item.excerpt}</p> : null}
      <ContentBlocks blocks={item.blocks} />
      <footer className="reader-footer">
        <span className="muted small">
          Ditulis oleh{" "}
          <Link to={`/u/${item.authorHandle}`}>{item.authorName}</Link>
        </span>
      </footer>
    </article>
  );

  const overlays = (
    <>
      <LoadingOverlay open={pdfBusy} label="Menyiapkan PDF…" />
      <Toast message={toast} onClose={() => setToast("")} />
    </>
  );

  if (status === "ready") {
    return (
      <Layout>
        {body}
        {overlays}
      </Layout>
    );
  }
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="container page">{body}</main>
      {overlays}
    </div>
  );
}
