import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PublicHeader } from "../components/PublicHeader";
import { listPublishedArticles } from "../lib/db";
import { blocksPlainText, firstImage } from "../lib/content";
import { formatDate, truncate } from "../lib/format";
import type { Article } from "../types";

export function LandingPage() {
  const [articles, setArticles] = useState<Article[]>([]);

  useEffect(() => {
    let active = true;
    listPublishedArticles(4)
      .then((items) => {
        if (active) setArticles(items);
      })
      .catch(() => {
        if (active) setArticles([]);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="public-page landing">
      <PublicHeader />

      <main>
        <section className="landing-hero">
          <div className="hero-orbit">
            <Link className="orbit-label orbit-top" to="/masuk?mode=daftar">
              Buat soal
            </Link>
            <Link className="orbit-label orbit-right" to="/artikel">
              Artikel
            </Link>
            <Link className="orbit-label orbit-bottom" to="/materi">
              Materi
            </Link>
            <Link className="orbit-label orbit-left" to="/masuk">
              Kerjakan
            </Link>
            <img
              className="hero-logo"
              src="/soalin-logo.svg"
              alt="Soalin"
              width="760"
              height="240"
            />
          </div>
          <p className="landing-lede">
            Soal, catatan, dan materi belajar dalam satu tempat yang tenang.
          </p>
          <div className="landing-actions">
            <Link className="button button-primary" to="/masuk?mode=daftar">
              Mulai sekarang
            </Link>
            <Link className="button" to="/artikel">
              Baca artikel
            </Link>
          </div>
        </section>

        <section className="landing-points" id="tentang">
          <div id="panduan">
            <h2>Buat soal</h2>
            <p>Susun set soal, lalu gabungkan beberapa set menjadi koleksi.</p>
          </div>
          <div>
            <h2>Kerjakan</h2>
            <p>Timer, progres, navigasi soal, dan jawaban tersimpan otomatis.</p>
          </div>
          <div>
            <h2>Tulis</h2>
            <p>Catatan dengan markdown, tabel, gambar, LaTeX, video, dan PDF.</p>
          </div>
          <div>
            <h2>Bagikan</h2>
            <p>Bagikan tautan soal atau catatan, atau unduh sebagai PDF.</p>
          </div>
        </section>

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
                <Link
                  className="article-row"
                  to={`/artikel/${article.id}`}
                  key={article.id}
                >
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

        <section className="landing-by-soalin">
          <div>
            <p className="eyebrow">By Soalin</p>
            <h2>Materi pelajaran yang tersusun rapi.</h2>
            <p className="muted">
              Matematika, bahasa, sains, dan lainnya dalam satu halaman.
            </p>
          </div>
          <Link className="button" to="/materi">
            Buka materi
          </Link>
        </section>
      </main>
    </div>
  );
}
