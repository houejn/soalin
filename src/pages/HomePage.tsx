import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  listOwnedExams,
  listPublishedArticles,
  listStudentAttempts,
} from "../lib/db";
import { blocksPlainText, firstImage } from "../lib/content";
import { logError } from "../lib/errors";
import { formatDate, percentage, truncate } from "../lib/format";
import type { Article, Attempt, Exam } from "../types";
import { ErrorState, Loading } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";
import {
  BookIcon,
  EditIcon,
  GroupIcon,
  MessageIcon,
  NoteIcon,
  SearchIcon,
  UserIcon,
} from "../components/Icons";

export function HomePage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [owned, setOwned] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      const [ownedItems, attemptItems, articleItems] = await Promise.all([
        listOwnedExams(profile.uid),
        listStudentAttempts(profile.uid, 60),
        listPublishedArticles(5),
      ]);
      setOwned(ownedItems);
      setAttempts(attemptItems);
      setArticles(articleItems);
    } catch (loadError) {
      logError("home", loadError);
      setError(
        loadError instanceof Error ? loadError.message : "Beranda belum dapat dimuat.",
      );
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    void load();
  }, [load]);

  const inProgress = attempts.filter(
    (attempt) => attempt.status === "in_progress",
  );
  const history = attempts
    .filter((attempt) => attempt.status === "graded")
    .slice(0, 6);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/cari-soal?q=${encodeURIComponent(value)}` : "/cari-soal");
  }

  if (!profile) return <Loading />;
  if (loading) return <Loading label="Memuat beranda…" />;
  if (error) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="home-layout">
      <div className="home-main">
        <h1 className="home-greeting">
          Halo, {profile.displayName.split(" ")[0]}.
        </h1>

        <section className="home-tools" aria-label="Pintasan">
          <div className="home-tool home-tool-search">
            <SearchIcon size={18} />
            <form className="home-search" onSubmit={handleSearch} role="search">
              <label className="sr-only" htmlFor="home-exam-search">
                Cari soal
              </label>
              <input
                id="home-exam-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari soal…"
              />
              <button type="submit" className="button button-small">
                Cari
              </button>
            </form>
          </div>

          <Link className="home-tool" to="/cari-soal">
            <SearchIcon size={18} />
            <span>
              <strong>Soal</strong>
              <small>Temukan soal</small>
            </span>
          </Link>

          <Link className="home-tool" to="/buat-ujian">
            <EditIcon size={18} />
            <span>
              <strong>Buat soal</strong>
              <small>Soal baru</small>
            </span>
          </Link>

          <Link className="home-tool" to="/cari-profil">
            <UserIcon size={18} />
            <span>
              <strong>Profil</strong>
              <small>Cari pengguna</small>
            </span>
          </Link>

          <Link className="home-tool" to="/pesan">
            <MessageIcon size={18} />
            <span>
              <strong>Pesan</strong>
              <small>Kotak masuk</small>
            </span>
          </Link>

          <Link className="home-tool" to="/tulis">
            <NoteIcon size={18} />
            <span>
              <strong>Catatan</strong>
              <small>Catatan saya</small>
            </span>
          </Link>

          <Link className="home-tool" to="/grup">
            <GroupIcon size={18} />
            <span>
              <strong>Grup</strong>
              <small>Diskusi</small>
            </span>
          </Link>

          <Link className="home-tool" to="/materi">
            <BookIcon size={18} />
            <span>
              <strong>By Soalin</strong>
              <small>Materi pelajaran</small>
            </span>
          </Link>
        </section>

        {inProgress.length > 0 ? (
          <section className="home-section">
            <div className="section-head">
              <h2>Lanjutkan</h2>
            </div>
            <ul className="exam-list minimal">
              {inProgress.slice(0, 4).map((attempt) => (
                <li className="minimal-row" key={attempt.id}>
                  <div>
                    <Link to={`/kerjakan/${attempt.id}`}>{attempt.examTitle}</Link>
                    <span className="muted small">Belum selesai</span>
                  </div>
                  <Link className="button button-small" to={`/kerjakan/${attempt.id}`}>
                    Lanjutkan
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="home-section">
          <div className="section-head">
            <h2>Riwayat soal</h2>
          </div>
          {history.length === 0 ? (
            <p className="empty-line">Belum ada hasil.</p>
          ) : (
            <ul className="history-list">
              {history.map((attempt) => (
                <li className="history-row" key={attempt.id}>
                  <div>
                    <Link to={`/hasil/${attempt.id}`}>{attempt.examTitle}</Link>
                    <span className="muted small">
                      {formatDate(attempt.gradedAt || attempt.startedAt)}
                    </span>
                  </div>
                  <strong>
                    {attempt.percentage ??
                      percentage(attempt.score || 0, attempt.maxScore)}
                    %
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="home-section">
          <div className="section-head">
            <h2>Soal saya</h2>
            <Link className="small" to="/buat-ujian">
              Buat soal
            </Link>
          </div>
          {owned.length === 0 ? (
            <p className="empty-line">
              Belum ada soal. <Link to="/buat-ujian">Buat sekarang.</Link>
            </p>
          ) : (
            <ul className="exam-list">
              {owned.slice(0, 6).map((exam) => (
                <ExamRow key={exam.id} exam={exam} owner />
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="home-sidebar" aria-label="Artikel by Soalin">
        <section className="sidebar-articles">
          <div className="section-head">
            <h2>Artikel by Soalin</h2>
            <Link className="small" to="/artikel">
              Semua
            </Link>
          </div>
          {articles.length === 0 ? (
            <p className="empty-line">Belum ada artikel.</p>
          ) : (
            articles.map((article) => (
              <Link
                className="sidebar-article"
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
                <span>
                  <strong>{article.title}</strong>
                  <small className="muted">
                    {truncate(
                      article.excerpt ||
                        blocksPlainText(article.blocks) ||
                        "Artikel Soalin.",
                      65,
                    )}
                  </small>
                </span>
              </Link>
            ))
          )}
        </section>
      </aside>
    </div>
  );
}
