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
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";
import { PageHeading } from "../components/PageHeading";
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
  const [copied, setCopied] = useState(false);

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

  async function handleCopy() {
    if (!person) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/u/${person.handle}`,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // abaikan
    }
  }

  if (loading) return <Loading label="Memuat profil…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!person) {
    return (
      <EmptyState title="Profil tidak ditemukan">
        Periksa kembali ID profil. Formatnya tiga huruf dan tiga angka.
      </EmptyState>
    );
  }

  return (
    <div>
      <PageHeading
        title={isMe ? "Profil saya" : "Profil"}
        subtitle={`@${person.handle}`}
        actions={
          isMe ? (
            <Link className="button" to="/pengaturan">
              Pengaturan
            </Link>
          ) : (
            <Link
              className="button button-primary"
              to={`/pesan/baru?to=${person.handle}`}
            >
              Kirim pesan
            </Link>
          )
        }
      />

      <div className="profile-layout">
        <aside className="profile-identity">
          <UserAvatar
            name={person.displayName}
            photoURL={person.photoURL}
            size="xl"
          />
          <h2>{person.displayName}</h2>
          <p className="muted">@{person.handle}</p>
          {person.isAdmin ? <span className="small-label">Admin</span> : null}
          <p className="profile-bio">{person.bio || "Belum ada bio."}</p>
          <p className="muted small">
            Bergabung {formatDate(person.createdAt)}
          </p>
          <button
            type="button"
            className="button button-small button-block"
            onClick={handleCopy}
          >
            {copied ? "Tersalin" : "Salin tautan profil"}
          </button>

          {isMe ? (
            <div className="identity-stats">
              <div>
                <strong>{person.stats.attempts}</strong>
                <span>ujian selesai</span>
              </div>
              <div>
                <strong>{average}%</strong>
                <span>rata-rata</span>
              </div>
              <div>
                <strong>{exams.length}</strong>
                <span>ujian dibuat</span>
              </div>
              <div>
                <strong>{posts.length}</strong>
                <span>tulisan</span>
              </div>
            </div>
          ) : null}
        </aside>

        <div className="profile-content">
          <section className="home-section">
            <div className="section-head">
              <h2>Tulisan &amp; rangkuman</h2>
              {isMe ? (
                <Link className="small" to="/tulis">
                  Kelola tulisan
                </Link>
              ) : null}
            </div>
            {posts.length === 0 ? (
              <EmptyState title="Belum ada tulisan publik">
                {isMe
                  ? "Buat rangkuman atau buku dari menu Tulis."
                  : "Pengguna ini belum membagikan rangkuman."}
              </EmptyState>
            ) : (
              <div className="post-list">
                {posts.map((post) => (
                  <Link className="post-row" to={`/t/${post.id}`} key={post.id}>
                    <div>
                      <span className="small-label">
                        {post.kind === "buku" ? "Buku" : "Rangkuman"}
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
            <section className="home-section">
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
            <section className="home-section">
              <div className="section-head">
                <h2>Riwayat saya</h2>
                <span className="muted small">{attempts.length}</span>
              </div>
              {attempts.length === 0 ? (
                <EmptyState title="Belum ada riwayat" />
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
      </div>

    </div>
  );
}
