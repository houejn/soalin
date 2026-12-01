import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getProfileByHandle,
  listPublicExams,
  listStudentAttempts,
  listUsers,
} from "../lib/db";
import { logError } from "../lib/errors";
import type { Attempt, Exam, UserProfile } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";
import { PageHeading } from "../components/PageHeading";
import { UserAvatar } from "../components/UserAvatar";

export function SearchPage() {
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const q = params.get("q") || "";
  const [exams, setExams] = useState<Exam[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [directProfile, setDirectProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      const [loadedExams, loadedUsers, loadedAttempts] = await Promise.all([
        listPublicExams(100),
        listUsers(120),
        listStudentAttempts(profile.uid, 60),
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

  if (loading) return <Loading label="Memuat pencarian…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div>
      <PageHeading
        title={q ? `Pencarian “${q}”` : "Cari"}
        subtitle={`${examResults.length} ujian · ${userResults.length} profil`}
      />

      <div className="search-layout">
        <section className="home-section">
          <div className="section-head">
            <h2>Ujian</h2>
          </div>
          {examResults.length === 0 ? (
            <EmptyState title="Ujian tidak ditemukan" />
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
        </section>

        <aside className="search-side">
          <div className="side-section">
            <div className="section-head">
              <h2>Profil</h2>
            </div>
            {userResults.length === 0 ? (
              <p className="muted small">Profil tidak ditemukan.</p>
            ) : (
              <ul className="people-list">
                {userResults.map((user) => (
                  <li key={user.uid}>
                    <Link to={`/u/${user.handle}`}>
                      <UserAvatar
                        name={user.displayName}
                        photoURL={user.photoURL}
                        size="sm"
                      />
                      <span>
                        <strong>{user.displayName}</strong>
                        <small>@{user.handle}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="side-section">
            <h2>Pencarian</h2>
            <p className="small muted">
              Gunakan kolom pencarian di header. Cari judul ujian, nama mapel,
              nama pengguna, atau ID tiga huruf tiga angka.
            </p>
            {q ? (
              <p className="small muted">
                Data yang dipindai maksimal 100 ujian publik dan 120 profil
                terbaru.
              </p>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
