import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  listAllExams,
  listCollections,
  listFeaturedExams,
  listPublicExams,
  listStudentAttempts,
} from "../lib/db";
import { logError } from "../lib/errors";
import type { Attempt, Collection, Exam } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";

export function ExamSearchPage() {
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const q = params.get("q") || "";
  const [input, setInput] = useState(q);
  const [featured, setFeatured] = useState<Exam[]>([]);
  const [allExams, setAllExams] = useState<Exam[]>([]);
  const [publicExams, setPublicExams] = useState<Exam[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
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
      const [
        loadedFeatured,
        loadedAll,
        loadedPublic,
        loadedCollections,
        loadedAttempts,
      ] = await Promise.all([
        listFeaturedExams(100),
        listAllExams(100),
        listPublicExams(100),
        listCollections(60),
        listStudentAttempts(profile.uid, 60),
      ]);
      setFeatured(loadedFeatured);
      setAllExams(loadedAll);
      setPublicExams(loadedPublic);
      setCollections(loadedCollections);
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
  const visibleExams = useMemo(() => {
    const source = needle
      ? publicExams
      : allExams.filter((exam) => exam.featured || exam.bySoalin);
    return source
      .filter((exam) => {
        if (!needle) return true;
        return [exam.title, exam.description, exam.ownerName, exam.ownerHandle]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      })
      .sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || 0;
        const bTime = b.createdAt?.toMillis?.() || 0;
        return bTime - aTime;
      })
      .slice(0, needle ? 40 : 12);
  }, [publicExams, featured, needle]);

  const visibleCollections = useMemo(() => {
    const source = needle
      ? collections
      : collections.filter(
          (collection) => collection.featured || collection.bySoalin,
        );
    if (!needle) return source;
    return source.filter((collection) =>
      [collection.title, collection.description, collection.ownerHandle]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [collections, needle]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = input.trim();
    navigate(value ? `/cari-soal?q=${encodeURIComponent(value)}` : "/cari-soal");
  }

  if (loading) return <Loading label="Memuat soal…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const hasResults = visibleExams.length > 0 || visibleCollections.length > 0;

  return (
    <div className="search-page">
      <div className="search-title-row">
        <h1 className="page-title">Temukan soal</h1>
        <Link className="button" to="/koleksi/baru">
          Buat koleksi
        </Link>
      </div>
      <form className="inline-search" onSubmit={handleSubmit} role="search">
        <input
          type="search"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Cari soal atau koleksi…"
          aria-label="Cari soal"
        />
        <button type="submit" className="button button-primary">
          Cari
        </button>
      </form>

      {needle ? (
        <p className="result-count">
          {visibleExams.length + visibleCollections.length} hasil untuk “{q}”
        </p>
      ) : null}

      {!hasResults ? (
        <EmptyState
          title={
            needle ? "Tidak ditemukan" : "Belum ada soal pilihan admin"
          }
        />
      ) : (
        <>
          {visibleCollections.length > 0 ? (
            <div className="collection-list">
              {visibleCollections.map((collection) => (
                <Link
                  className="collection-card"
                  to={`/koleksi/${collection.id}`}
                  key={collection.id}
                >
                  <span className="small-label">
                    {collection.bySoalin
                      ? "Koleksi · By Soalin"
                      : `Koleksi · @${collection.ownerHandle || collection.ownerName}`}
                    {collection.featured ? " · Disematkan" : ""}
                  </span>
                  <strong>{collection.title}</strong>
                  <span className="muted small">
                    {collection.examIds.length} set soal
                  </span>
                </Link>
              ))}
            </div>
          ) : null}

          {visibleExams.length > 0 ? (
            <ul className="exam-list">
              {visibleExams.map((exam) => (
                <ExamRow
                  key={exam.id}
                  exam={exam}
                  owner={exam.ownerUid === profile?.uid}
                  attempt={latest.get(exam.id)}
                />
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  );
}
