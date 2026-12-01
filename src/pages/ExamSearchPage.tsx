import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { listPublicExams, listStudentAttempts } from "../lib/db";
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
        listPublicExams(100),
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
    const sorted = [...exams].sort((a, b) => {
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
        ...exam.subjects.map((subject) => subject.name),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [exams, needle]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = input.trim();
    navigate(value ? `/cari-soal?q=${encodeURIComponent(value)}` : "/cari-soal");
  }

  if (loading) return <Loading label="Memuat ujian…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="search-page">
      <h1 className="page-title">Cari ujian</h1>
      <form className="inline-search" onSubmit={handleSubmit} role="search">
        <input
          type="search"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Judul, mapel, atau pembuat…"
          aria-label="Cari ujian"
        />
        <button type="submit" className="button button-primary">
          Cari
        </button>
      </form>

      {needle ? (
        <p className="result-count">
          {results.length} ujian untuk “{q}”
        </p>
      ) : null}

      {results.length === 0 ? (
        <EmptyState title="Ujian tidak ditemukan" />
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
