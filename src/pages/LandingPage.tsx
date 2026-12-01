import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PublicFooter, PublicHeader } from "../components/PublicHeader";
import { listPublishedArticles } from "../lib/db";
import { blocksPlainText } from "../lib/content";
import { formatDate, truncate } from "../lib/format";
import type { Article } from "../types";

export function LandingPage() {
  const [articles, setArticles] = useState<Article[]>([]);

  useEffect(() => {
    let active = true;
    listPublishedArticles(3)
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
    <div className="public-page">
      <PublicHeader />

      <main>
        <section className="landing-intro">
          <h1>Ujian dan catatan belajar.</h1>
          <p className="landing-lede">
            Buat ujian, kerjakan dengan fokus, dan tulis rangkuman yang bisa
            dibagikan.
          </p>
          <div className="landing-actions">
            <Link className="button button-primary" to="/masuk?mode=daftar">
              Mulai sekarang
            </Link>
          </div>
        </section>

        <section className="landing-points" id="tentang">
          <div id="panduan">
            <h2>Buat ujian</h2>
            <p>Satu mapel atau beberapa bagian, dengan soal pilihan ganda sampai uraian.</p>
          </div>
          <div>
            <h2>Kerjakan</h2>
            <p>Timer, progres, navigasi soal, dan jawaban tersimpan otomatis.</p>
          </div>
          <div>
            <h2>Tulis</h2>
            <p>Rangkuman dan artikel dengan tabel, gambar, LaTeX, video, dan PDF.</p>
          </div>
          <div>
            <h2>Bagikan</h2>
            <p>Bagikan tautan ujian atau tulisan, atau cetak sebagai PDF.</p>
          </div>
        </section>

        {articles.length > 0 ? (
          <section className="landing-articles" id="artikel">
            <div className="section-head">
              <h2>Artikel</h2>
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

      <PublicFooter />
    </div>
  );
}
