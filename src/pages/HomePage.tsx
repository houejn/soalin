import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  listOwnedExams,
  listPublicExams,
  listStudentAttempts,
} from "../lib/db";
import { logError } from "../lib/errors";
import type { Attempt, Exam } from "../types";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";
import { PageHeading } from "../components/PageHeading";

export function HomePage() {
  const { profile } = useAuth();
  const [owned, setOwned] = useState<Exam[]>([]);
  const [publicExams, setPublicExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      const [ownedItems, availableItems, attemptItems] = await Promise.all([
        listOwnedExams(profile.uid),
        listPublicExams(80),
        listStudentAttempts(profile.uid, 60),
      ]);
      setOwned(ownedItems);
      setPublicExams(availableItems.filter((exam) => exam.ownerUid !== profile.uid));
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

  const latestAttempts = useMemo(() => {
    const map = new Map<string, Attempt>();
    for (const attempt of attempts) {
      const current = map.get(attempt.examId);
      const currentTime = current?.startedAt?.toMillis?.() || 0;
      const attemptTime = attempt.startedAt?.toMillis?.() || 0;
      if (!current || attemptTime > currentTime) map.set(attempt.examId, attempt);
    }
    return map;
  }, [attempts]);

  const inProgress = attempts.filter(
    (attempt) => attempt.status === "in_progress",
  );

  if (!profile) return <Loading />;
  if (loading) return <Loading label="Memuat beranda…" />;
  if (error) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="home-page">
      <PageHeading
        title={`Halo, ${profile.displayName.split(" ")[0]}.`}
        subtitle="Pilih satu hal untuk dikerjakan. Detail ada di halaman masing-masing."
      />

      <section className="quick-actions" aria-label="Aksi cepat">
        <Link className="quick-action" to="/buat-ujian">
          <span className="quick-action-label">Buat ujian</span>
          <span className="quick-action-desc">Susun soal dan bagian mapel.</span>
        </Link>
        <Link className="quick-action" to="/tulis/baru?kind=ringkasan">
          <span className="quick-action-label">Tulis rangkuman</span>
          <span className="quick-action-desc">Teks, gambar, tabel, LaTeX, video.</span>
        </Link>
        <Link className="quick-action" to="/pesan">
          <span className="quick-action-label">Pesan</span>
          <span className="quick-action-desc">Baca dan kirim pesan ke pengguna.</span>
        </Link>
        <Link className="quick-action" to="/artikel">
          <span className="quick-action-label">Artikel</span>
          <span className="quick-action-desc">Baca catatan dan pengumuman.</span>
        </Link>
      </section>

      {inProgress.length > 0 ? (
        <section className="home-section">
          <div className="section-head">
            <h2>Lanjutkan</h2>
            <span className="muted small">{inProgress.length} belum selesai</span>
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
          <EmptyState title="Belum ada ujian">
            Buat ujian pertama, lalu tambahkan soal di halaman kelola.
          </EmptyState>
        ) : (
          <ul className="exam-list">
            {owned.slice(0, 5).map((exam) => (
              <ExamRow key={exam.id} exam={exam} owner />
            ))}
          </ul>
        )}
      </section>

      <section className="home-section">
        <div className="section-head">
          <h2>Ujian tersedia</h2>
          <Link className="small" to="/cari">
            Cari ujian
          </Link>
        </div>
        {publicExams.length === 0 ? (
          <EmptyState title="Belum ada ujian publik" />
        ) : (
          <ul className="exam-list">
            {publicExams.slice(0, 5).map((exam) => (
              <ExamRow
                key={exam.id}
                exam={exam}
                attempt={latestAttempts.get(exam.id)}
              />
            ))}
          </ul>
        )}
      </section>

      {owned.length === 0 && publicExams.length === 0 ? (
        <Notice kind="info" title="Mulai dari sini">
          Buat ujian atau buka tautan ujian yang dibagikan pengguna lain.
        </Notice>
      ) : null}
    </div>
  );
}
