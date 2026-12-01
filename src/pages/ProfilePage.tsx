import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getProfileByHandle,
  listOwnedExams,
  listStudentAttempts,
  listUserPosts,
  listUserPublicPosts,
} from "../lib/db";
import { blocksPlainText, kindLabel } from "../lib/content";
import { formatDate, percentage, truncate } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Attempt, Exam, Post, UserProfile } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";
import { UserAvatar } from "../components/UserAvatar";

export function ProfilePage() {
  const { handle = "" } = useParams();
  const { profile: me } = useAuth();
  const [person, setPerson] = useState<UserProfile | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isMe = Boolean(me && person && me.uid === person.uid);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const loaded = await getProfileByHandle(handle);
      setPerson(loaded);
      if (!loaded) return;
      const ownProfile = me?.uid === loaded.uid;
      const [loadedExams, loadedPosts, loadedAttempts] = await Promise.all([
        listOwnedExams(loaded.uid),
        ownProfile ? listUserPosts(loaded.uid) : listUserPublicPosts(loaded.uid),
        ownProfile ? listStudentAttempts(loaded.uid, 30) : Promise.resolve([]),
      ]);
      setExams(
        ownProfile
          ? loadedExams
          : loadedExams.filter((exam) => exam.visibility === "public"),
      );
      setPosts(loadedPosts);
      setAttempts(loadedAttempts);
    } catch (loadError) {
      logError("profile", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [handle, me?.uid]);

  useEffect(() => {
    void load();
  }, [load]);

  const average = useMemo(() => {
    if (!person?.stats.totalMax) return 0;
    return Math.round((person.stats.totalScore / person.stats.totalMax) * 100);
  }, [person]);

  if (loading) return <Loading label="Memuat profil…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!person) {
    return <EmptyState title="Profil tidak ditemukan" />;
  }

  return (
    <div className="profile-page">
      <header className="profile-head">
        <UserAvatar
          name={person.displayName}
          photoURL={person.photoURL}
          size="lg"
          shape="square"
        />
        <div className="profile-head-main">
          <div className="profile-name-row">
            <h1>{person.displayName}</h1>
            {!isMe ? (
              <Link
                className="profile-dm"
                to={`/pesan/baru?to=${person.handle}`}
              >
                Kirim pesan
              </Link>
            ) : null}
          </div>
          <p className="profile-meta">
            @{person.handle} · Bergabung {formatDate(person.createdAt)}
            {person.isAdmin && isMe ? " · Admin" : ""}
          </p>
          {person.bio ? <p className="profile-bio">{person.bio}</p> : null}
        </div>
      </header>

      <div className="profile-under">
        {isMe ? (
          <p className="profile-stats">
            {person.stats.attempts} ujian selesai · {average}% rata-rata ·{" "}
            {exams.length} ujian dibuat · {posts.length} tulisan
          </p>
        ) : null}
        <span className="profile-links">
          {isMe ? <Link to="/pengaturan">Pengaturan</Link> : null}
          {isMe ? <Link to="/tulis">Kelola tulisan</Link> : null}
        </span>
      </div>

      <section className="profile-section">
        <div className="section-head">
          <h2>Tulisan</h2>
        </div>
        {posts.length === 0 ? (
          <p className="empty-line">Belum ada tulisan publik.</p>
        ) : (
          <div className="post-list">
            {posts.map((post) => (
              <Link className="post-row" to={`/t/${post.id}`} key={post.id}>
                <div>
                  <span className="small-label">
                    {post.clusterName || kindLabel(post.kind)}
                  </span>
                  <h3>{post.title}</h3>
                  <p className="muted small">
                    {truncate(
                      post.excerpt ||
                        blocksPlainText(post.blocks) ||
                        "Tanpa ringkasan.",
                      150,
                    )}
                  </p>
                </div>
                <span className="muted small">
                  {formatDate(post.createdAt)}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {exams.length > 0 ? (
        <section className="profile-section">
          <div className="section-head">
            <h2>Ujian</h2>
            <span className="muted small">{exams.length}</span>
          </div>
          <ul className="exam-list">
            {exams.slice(0, 6).map((exam) => (
              <ExamRow key={exam.id} exam={exam} owner={isMe} />
            ))}
          </ul>
        </section>
      ) : null}

      {isMe ? (
        <section className="profile-section">
          <div className="section-head">
            <h2>Riwayat</h2>
            <span className="muted small">{attempts.length}</span>
          </div>
          {attempts.length === 0 ? (
            <p className="empty-line">Belum ada riwayat.</p>
          ) : (
            <table className="table table-compact">
              <thead>
                <tr>
                  <th>Ujian</th>
                  <th>Nilai</th>
                  <th>Tanggal</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {attempts.slice(0, 10).map((attempt) => (
                  <tr key={attempt.id}>
                    <td>{truncate(attempt.examTitle, 60)}</td>
                    <td>
                      {attempt.status === "graded"
                        ? `${attempt.score}/${attempt.maxScore} (${percentage(
                            attempt.score || 0,
                            attempt.maxScore,
                          )}%)`
                        : "Belum selesai"}
                    </td>
                    <td>{formatDate(attempt.startedAt)}</td>
                    <td>
                      <Link
                        className="small"
                        to={
                          attempt.status === "graded"
                            ? `/hasil/${attempt.id}`
                            : `/kerjakan/${attempt.id}`
                        }
                      >
                        Buka
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : null}
    </div>
  );
}
