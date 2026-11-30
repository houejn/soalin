import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getProfileByHandle,
  listPublicExams,
  listStudentAttempts,
  listUsers,
} from "../lib/db";
import { initials, roleLabel, truncate } from "../lib/format";
import { logError } from "../lib/errors";
import type { Attempt, Exam, UserProfile } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";
import { PageHeading } from "../components/PageHeading";

export function SearchPage() {
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const [input, setInput] = useState(q);
  const [exams, setExams] = useState<Exam[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [directProfile, setDirectProfile] = useState<UserProfile | null>(null);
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
      const [loadedExams, loadedUsers, loadedAttempts] = await Promise.all([
        listPublicExams(100),
        listUsers(120),
        listStudentAttempts(profile.uid),
      ]);
      setExams(loadedExams);
      setUsers(loadedUsers);
      setAttempts(loadedAttempts);
    } catch (loadError) {
      logError("search", loadError);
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

  const needle = q.trim().toLowerCase().replace(/^@/, "");

  useEffect(() => {
    if (!needle || !/^[a-z0-9][a-z0-9_-]{2,23}$/.test(needle)) {
      setDirectProfile(null);
      return;
    }
    let active = true;
    getProfileByHandle(needle)
      .then((found) => {
        if (active) setDirectProfile(found);
      })
      .catch(() => {
        if (active) setDirectProfile(null);
      });
    return () => {
      active = false;
    };
  }, [needle]);

  const examResults = useMemo(() => {
    if (!needle) return exams.slice(0, 12);
    return exams.filter((exam) => {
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

  const userResults = useMemo(() => {
    const base = !needle
      ? users.slice(0, 10)
      : users.filter((user) =>
          [user.displayName, user.handle, user.bio]
            .join(" ")
            .toLowerCase()
            .includes(needle),
        );
    if (directProfile && !base.some((user) => user.uid === directProfile.uid)) {
      return [directProfile, ...base];
    }
    return base;
  }, [users, needle, directProfile]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = input.trim();
    if (!value) {
      setParams({});
      return;
    }
    setParams({ q: value });
  }

  if (loading) return <Loading label="Memuat pencarian…" />;
  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={() => {
          void load();
        }}
      />
    );
  }

  return (
    <div>
      <PageHeading
        title="Pencarian"
        subtitle="Cari berdasarkan judul ujian, mapel, nama, atau ID profil."
      />

      <form className="search-page-form" onSubmit={handleSubmit} role="search">
        <label className="sr-only" htmlFor="search-page-input">
          Kata kunci
        </label>
        <input
          id="search-page-input"
          type="search"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Contoh: matematika, bu-rani, pecahan…"
          autoFocus
        />
        <button type="submit" className="button button-primary">
          Cari
        </button>
      </form>

      <div className="search-summary">
        {q ? (
          <>
            Hasil untuk <strong>“{q}”</strong>: {examResults.length} ujian,{" "}
            {userResults.length} profil.
          </>
        ) : (
          <>
            Menampilkan ujian terbaru dan profil yang terdaftar. Ketik kata kunci
            untuk menyaring.
          </>
        )}
      </div>

      <div className="search-layout">
        <section className="panel">
          <div className="panel-heading">
            <h2>Ujian</h2>
            <span className="panel-hint">{examResults.length} hasil</span>
          </div>
          <div className="panel-body">
            {examResults.length === 0 ? (
              <EmptyState title="Ujian tidak ditemukan">
                Coba kata kunci lain atau buka profil examiner secara langsung.
              </EmptyState>
            ) : (
              <ul className="exam-list">
                {examResults.map((exam) => (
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
        </section>

        <aside className="search-side">
          <div className="side-card">
            <div className="side-card-head">
              <h2>Profil</h2>
              <span className="muted small">{userResults.length}</span>
            </div>
            {userResults.length === 0 ? (
              <p className="muted small">Profil tidak ditemukan.</p>
            ) : (
              <ul className="people-list">
                {userResults.map((user) => (
                  <li key={user.uid}>
                    <Link to={`/u/${user.handle}`}>
                      <span className="avatar avatar-tiny">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt=""
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          initials(user.displayName)
                        )}
                      </span>
                      <span>
                        <strong>
                          {user.displayName}
                          {user.uid === profile?.uid ? " (kamu)" : ""}
                        </strong>
                        <small>
                          @{user.handle} · {roleLabel(user.role)}
                        </small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="side-card">
            <h2>Tips</h2>
            <p className="small muted">
              ID examiner dapat dibagikan, misalnya{" "}
              <code>@{profile?.handle || "bu-rani"}</code>. Buka{" "}
              <code>/u/ID</code> untuk melihat daftar ujian dan soal yang
              tersedia.
            </p>
            <p className="small muted">
              Pencarian memeriksa maksimal 100 ujian publik dan 120 profil
              terbaru. Untuk data besar, gunakan ID yang spesifik atau buka
              profil langsung.
            </p>
          </div>

          <div className="side-card">
            <h2>Ujian terbaru</h2>
            <ul className="plain-links">
              {exams.slice(0, 6).map((exam) => (
                <li key={exam.id}>
                  <Link to={`/ujian/${exam.id}`}>
                    {truncate(exam.title, 52)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
