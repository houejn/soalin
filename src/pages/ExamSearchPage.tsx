import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { listFeaturedExams, listStudentAttempts } from "../lib/db";
import { logError } from "../lib/errors";
import type { Attempt, Exam } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";

export function ExamSearchPage() {
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const q = params.get("q") || "";
  const [input, setInput] = useState(q);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [bank, setBank] = useState<"all" | "single" | "playlist">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setInput(q);
  }, [q]);

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      const [loadedExams, loadedAttempts] = await Promise.all([
        listFeaturedExams(100),
        listStudentAttempts(profile.uid, 60),
      ]);
      setExams(loadedExams);
      setAttempts(loadedAttempts);
    } catch (loadError) {
      logError("exam-search", loadError);
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Pencarian belum dapat dimuat.",
      );
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    void load();
  }, [load]);

  const latest = useMemo(() => {
    const map = new Map<string, Attempt>();
    for (const attempt of attempts) {
      const current = map.get(attempt.examId);
      const currentTime = current?.startedAt?.toMillis?.() || 0;
      const attemptTime = attempt.startedAt?.toMillis?.() || 0;
      if (!current || attemptTime > currentTime) map.set(attempt.examId, attempt);
    }
    return map;
  }, [attempts]);

  const needle = q.trim().toLowerCase();
  const results = useMemo(() => {
    const sorted = [...exams]
      .filter((exam) => bank === "all" || exam.bankType === bank)
      .sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || 0;
        const bTime = b.createdAt?.toMillis?.() || 0;
        return bTime - aTime;
      });
    if (!needle) return sorted.slice(0, 30);
    return sorted.filter((exam) => {
      const haystack = [
        exam.title,
        exam.description,
        exam.ownerName,
        exam.ownerHandle,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [exams, needle, bank]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = input.trim();
    navigate(value ? `/cari-soal?q=${encodeURIComponent(value)}` : "/cari-soal");
  }

  if (loading) return <Loading label="Memuat soal…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="search-page">
      <h1 className="page-title">Temukan soal</h1>
      <form className="inline-search" onSubmit={handleSubmit} role="search">
        <input
          type="search"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Judul, mapel, atau pembuat…"
          aria-label="Cari soal"
        />
        <button type="submit" className="button button-primary">
          Cari
        </button>
      </form>

      <div className="segmented-control message-tabs">
        <button
          type="button"
          className={bank === "all" ? "active" : ""}
          onClick={() => setBank("all")}
        >
          Semua
        </button>
        <button
          type="button"
          className={bank === "single" ? "active" : ""}
          onClick={() => setBank("single")}
        >
          Soal
        </button>
        <button
          type="button"
          className={bank === "playlist" ? "active" : ""}
          onClick={() => setBank("playlist")}
        >
          Koleksi
        </button>
      </div>

      {needle ? (
        <p className="result-count">
          {results.length} hasil untuk “{q}”
        </p>
      ) : null}

      {results.length === 0 ? (
        <EmptyState title="Belum ada soal pilihan admin" />
      ) : (
        <ul className="exam-list">
          {results.map((exam) => (
            <ExamRow
              key={exam.id}
              exam={exam}
              owner={exam.ownerUid === profile?.uid}
              attempt={latest.get(exam.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
