import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { listPublishedArticles } from "../lib/db";
import { blocksPlainText, firstImage } from "../lib/content";
import { formatDate, truncate } from "../lib/format";
import type { Article } from "../types";
import { EmptyState, Loading } from "../components/Feedback";
import { Layout } from "../components/Layout";
import { PageHeading } from "../components/PageHeading";
import { PublicHeader } from "../components/PublicHeader";

export function ArticlesPage() {
  const { status } = useAuth();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listPublishedArticles(50)
      .then((items) => {
        if (active) setArticles(items);
      })
      .catch(() => {
        if (active) setArticles([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const body = (
    <div>
      <PageHeading
        title="Artikel by Soalin"
        subtitle="Catatan dan pengumuman perkembangan platform."
      />
      {loading ? (
        <Loading label="Memuat artikel…" />
      ) : articles.length === 0 ? (
        <EmptyState title="Belum ada artikel" />
      ) : (
        <div className="article-list public-article-list">
          {articles.map((article) => (
            <Link className="article-row" to={`/artikel/${article.id}`} key={article.id}>
              {firstImage(article.blocks) ? (
                <img
                  className="article-thumb article-thumb-md"
                  src={firstImage(article.blocks)}
                  alt=""
                  loading="lazy"
                />
              ) : null}
              <div>
                <h3>{article.title}</h3>
                <p className="muted small">
                  {truncate(
                    article.excerpt ||
                      blocksPlainText(article.blocks) ||
                      "Tanpa ringkasan.",
                    220,
                  )}
                </p>
              </div>
              <span className="muted small">{formatDate(article.createdAt)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );

  if (status === "ready") return <Layout>{body}</Layout>;
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="container page">{body}</main>
    </div>
  );
}
