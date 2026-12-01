import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { listOwnedExams, listStudentAttempts } from "../lib/db";
import { logError } from "../lib/errors";
import type { Attempt, Exam } from "../types";
import { ErrorState, Loading } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";

export function HomePage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [owned, setOwned] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      const [ownedItems, attemptItems] = await Promise.all([
        listOwnedExams(profile.uid),
        listStudentAttempts(profile.uid, 60),
      ]);
      setOwned(ownedItems);
      setAttempts(attemptItems);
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

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    navigate(`/cari-soal?q=${encodeURIComponent(value)}`);
  }

  if (!profile) return <Loading />;
  if (loading) return <Loading label="Memuat beranda…" />;
  if (error) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="home-page">
      <h1 className="home-greeting">Halo, {profile.displayName.split(" ")[0]}.</h1>

      <form className="home-search" onSubmit={handleSearch} role="search">
        <label className="sr-only" htmlFor="home-exam-search">
          Cari ujian
        </label>
        <input
          id="home-exam-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari ujian atau mapel…"
        />
        <button type="submit" className="button button-primary">
          Cari
        </button>
      </form>
      <p className="home-search-links">
        <Link to="/cari-soal">Semua ujian</Link>
        <Link to="/cari-profil">Cari profil</Link>
        <Link to="/buat-ujian">Buat ujian</Link>
      </p>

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
          <h2>Ujian saya</h2>
          <Link className="small" to="/buat-ujian">
            Buat baru
          </Link>
        </div>
        {owned.length === 0 ? (
          <p className="empty-line">
            Belum ada ujian. <Link to="/buat-ujian">Buat ujian pertama.</Link>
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
  );
}
