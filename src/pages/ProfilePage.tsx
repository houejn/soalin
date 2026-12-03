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
import { blocksPlainText } from "../lib/content";
import { formatDate, percentage, truncate } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Attempt, Exam, Post, UserProfile } from "../types";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";
import { MessageIcon } from "../components/Icons";
import { UserAvatar } from "../components/UserAvatar";

type Tab = "catatan" | "soal" | "riwayat";

export function ProfilePage() {
  const { handle = "" } = useParams();
  const { profile: me } = useAuth();
  const [person, setPerson] = useState<UserProfile | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [tab, setTab] = useState<Tab>("catatan");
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
          : loadedExams.filter((exam) => exam.featured),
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
  if (!person) return <EmptyState title="Profil tidak ditemukan" />;

  return (
    <div className="profile-page">
      <Breadcrumbs
        items={[
          { label: "Beranda", to: "/" },
          { label: `@${person.handle}` },
        ]}
      />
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
                <MessageIcon size={18} />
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

      {isMe ? (
        <section className="profile-stat-card">
          <div>
            <span className="muted small">Rata-rata</span>
            <strong>{average}%</strong>
          </div>
          <div className="profile-stat-main">
            <div className="profile-progress">
              <span style={{ width: `${average}%` }} />
            </div>
            <div className="profile-stat-metrics">
              <span>{person.stats.attempts} selesai</span>
              <span>{exams.length} soal</span>
              <span>{posts.length} catatan</span>
            </div>
          </div>
        </section>
      ) : null}

      {isMe ? (
        <div className="profile-under">
          <span className="profile-links">
            <Link to="/pengaturan">Pengaturan</Link>
            <Link to="/tulis">Kelola catatan</Link>
          </span>
        </div>
      ) : null}

      <nav className="profile-tabs" aria-label="Bagian profil">
        <button
          type="button"
          className={tab === "catatan" ? "active" : ""}
          onClick={() => setTab("catatan")}
        >
          Catatan <span>{posts.length}</span>
        </button>
        <button
          type="button"
          className={tab === "soal" ? "active" : ""}
          onClick={() => setTab("soal")}
        >
          Soal <span>{exams.length}</span>
        </button>
        {isMe ? (
          <button
            type="button"
            className={tab === "riwayat" ? "active" : ""}
            onClick={() => setTab("riwayat")}
          >
            Riwayat <span>{attempts.length}</span>
          </button>
        ) : null}
      </nav>

      {tab === "catatan" ? (
        <section className="profile-panel">
          {posts.length === 0 ? (
            <p className="empty-line">Belum ada catatan.</p>
          ) : (
            <div className="post-list">
              {posts.map((post) => (
                <Link className="post-row" to={`/t/${post.id}`} key={post.id}>
                  <div>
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
      ) : null}

      {tab === "soal" ? (
        <section className="profile-panel">
          {exams.length === 0 ? (
            <p className="empty-line">Belum ada soal.</p>
          ) : (
            <ul className="exam-list">
              {exams.map((exam) => (
                <ExamRow key={exam.id} exam={exam} owner={isMe} />
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {isMe && tab === "riwayat" ? (
        <section className="profile-panel">
          {attempts.length === 0 ? (
            <p className="empty-line">Belum ada riwayat.</p>
          ) : (
            <table className="table table-compact">
              <thead>
                <tr>
                  <th>Soal</th>
                  <th>Nilai</th>
                  <th>Tanggal</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {attempts.slice(0, 20).map((attempt) => (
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
