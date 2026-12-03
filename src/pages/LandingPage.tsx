import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PublicHeader } from "../components/PublicHeader";
import { listPublishedArticles, listPublishedMaterials } from "../lib/db";
import { blocksPlainText, firstImage } from "../lib/content";
import { formatDate, truncate } from "../lib/format";
import type { Article } from "../types";

export function LandingPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [materials, setMaterials] = useState<Article[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([listPublishedArticles(5), listPublishedMaterials(60)])
      .then(([articleItems, materialItems]) => {
        if (!active) return;
        setArticles(articleItems);
        setMaterials(materialItems);
      })
      .catch(() => {
        if (!active) return;
        setArticles([]);
        setMaterials([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const groups = Object.entries(
    materials.reduce<Record<string, Article[]>>((acc, item) => {
      const key = item.category.trim() || "Lainnya";
      acc[key] = [...(acc[key] || []), item];
      return acc;
    }, {}),
  ).slice(0, 3);

  return (
    <div className="public-page landing">
      <PublicHeader />

      <main>
        <section className="landing-hero">
          <div className="knowledge-stage" aria-hidden="true">
            <span className="knowledge-glow" />
            <span className="knowledge-ring ring-one" />
            <span className="knowledge-ring ring-two" />
            <span className="knowledge-ring ring-three" />
            <span className="knowledge-core">
              <span />
              <span />
              <span />
            </span>
            <span className="knowledge-orbit orbit-a" />
            <span className="knowledge-orbit orbit-b" />
            <span className="knowledge-orbit orbit-c" />
          </div>
          <p className="landing-kicker">Ruang belajar yang tenang</p>
          <h1 className="landing-hero-title">
            Pengetahuan yang bergerak bersamamu.
          </h1>
          <p className="landing-lede">
            Soal, catatan, dan materi yang bisa dibaca, dikerjakan, dan
            didiskusikan.
          </p>
          <div className="landing-actions">
            <Link className="button button-primary" to="/masuk?mode=daftar">
              Mulai sekarang
            </Link>
          </div>
        </section>

        {groups.length > 0 ? (
          <section className="landing-by-soalin">
            <div className="section-head">
              <div>
                <p className="eyebrow">By Soalin</p>
                <h2>Materi pelajaran</h2>
              </div>
              <Link className="small" to="/materi">
                Selanjutnya
              </Link>
            </div>
            <div className="landing-material-rows">
              {groups.map(([category, items]) => (
                <div className="landing-material-row" key={category}>
                  <h3>{category}</h3>
                  <ul>
                    {items.slice(0, 5).map((item) => (
                      <li key={item.id}>
                        <Link to={`/materi/${item.id}`}>{item.title}</Link>
                      </li>
                    ))}
                  </ul>
                  {items.length > 5 ? (
                    <Link className="material-more-link" to="/materi">
                      Selanjutnya
                    </Link>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {articles.length > 0 ? (
          <section className="landing-articles" id="artikel">
            <div className="section-head">
              <h2>Artikel by Soalin</h2>
              <Link className="small" to="/artikel">
                Semua
              </Link>
            </div>
            <div className="article-list">
              {articles.map((article) => (
                <Link className="article-row" to={`/artikel/${article.id}`} key={article.id}>
                  {firstImage(article.blocks) ? (
                    <img
                      className="article-thumb article-thumb-sm"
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
                        160,
                      )}
                    </p>
                  </div>
                  <span className="muted small">
                    {formatDate(article.createdAt)}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
