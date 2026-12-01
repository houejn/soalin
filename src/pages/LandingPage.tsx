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
        <section className="landing-hero">
          <p className="eyebrow">Belajar, menguji, dan membagikan</p>
          <h1>
            Satu tempat untuk ujian,
            <br />
            catatan, dan materi belajar.
          </h1>
          <p className="landing-lede">
            Buat asesmen dengan soal pilihan ganda sampai uraian, kerjakan
            dengan nyaman, lalu susun rangkuman yang bisa dibagikan atau
            dicetak.
          </p>
          <div className="landing-actions">
            <Link className="button button-primary" to="/masuk?mode=daftar">
              Mulai gratis
            </Link>
            <a className="button" href="#panduan">
              Lihat cara kerja
            </a>
          </div>
        </section>

        <section className="landing-features" id="tentang">
          <div className="section-intro">
            <p className="eyebrow">Yang bisa dilakukan</p>
            <h2>Fungsional, tanpa ribet.</h2>
          </div>
          <div className="feature-grid">
            <article className="feature-card">
              <span className="feature-number">01</span>
              <h3>Buat ujian</h3>
              <p>
                Satu mapel atau beberapa bagian mapel. Setiap bagian punya soal
                sendiri, tanpa tercampur.
              </p>
            </article>
            <article className="feature-card">
              <span className="feature-number">02</span>
              <h3>Kerjakan dengan fokus</h3>
              <p>
                Timer, progres, navigasi soal, dan simpan otomatis. Bisa
                dilanjutkan setelah menutup browser.
              </p>
            </article>
            <article className="feature-card">
              <span className="feature-number">03</span>
              <h3>Nilai dan tinjau</h3>
              <p>
                Soal objektif dinilai dari kunci. Isian dan uraian dinilai AI,
                lengkap dengan umpan balik.
              </p>
            </article>
            <article className="feature-card">
              <span className="feature-number">04</span>
              <h3>Rangkum &amp; bagikan</h3>
              <p>
                Susun rangkuman atau buku dengan teks, tabel, gambar, LaTeX,
                video, dan PDF. Cetak atau bagikan tautannya.
              </p>
            </article>
          </div>
        </section>

        <section className="landing-guide" id="panduan">
          <div className="section-intro">
            <p className="eyebrow">Panduan singkat</p>
            <h2>Tiga langkah untuk mulai.</h2>
          </div>
          <div className="guide-list">
            <div>
              <strong>1</strong>
              <div>
                <h3>Buat akun</h3>
                <p>Gunakan email atau Google. Pilih ID unik tiga huruf dan tiga angka.</p>
              </div>
            </div>
            <div>
              <strong>2</strong>
              <div>
                <h3>Buat ujian atau rangkuman</h3>
                <p>Tambahkan soal lewat form JSON, atau tulis materi dengan blok konten.</p>
              </div>
            </div>
            <div>
              <strong>3</strong>
              <div>
                <h3>Bagikan</h3>
                <p>Kirim tautan ujian atau publikasi rangkuman di profilmu.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-articles" id="artikel">
          <div className="section-intro section-intro-row">
            <div>
              <p className="eyebrow">Artikel</p>
              <h2>Catatan perkembangan platform.</h2>
            </div>
            <Link className="button button-small" to="/masuk">
              Masuk untuk menulis
            </Link>
          </div>
          {articles.length === 0 ? (
            <p className="muted">
              Belum ada artikel publik. Artikel dari admin akan tampil di sini.
            </p>
          ) : (
            <div className="article-list">
              {articles.map((article) => (
                <Link className="article-row" to={`/artikel/${article.id}`} key={article.id}>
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
                  <span className="muted small">{formatDate(article.createdAt)}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
