import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getFriends,
  getProfileByHandle,
  listOwnedExams,
  listStudentAttempts,
  toggleFriend,
} from "../lib/db";
import {
  formatDate,
  initials,
  percentage,
  roleLabel,
  truncate,
} from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Attempt, Exam, UserProfile } from "../types";
import {
  EmptyState,
  ErrorState,
  Loading,
  Notice,
} from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";
import {
  SubjectGrid,
  type SubjectSummary,
} from "../components/SubjectGrid";
import { PageHeading } from "../components/PageHeading";

function subjectProgress(attempts: Attempt[]): SubjectSummary[] {
  const map = new Map<string, SubjectSummary>();
  for (const attempt of attempts) {
    if (attempt.status !== "graded") continue;
    for (const item of attempt.subjectScores || []) {
      const key = item.subjectName.toLowerCase();
      const current = map.get(key) || {
        name: item.subjectName,
        questionCount: 0,
        examCount: 0,
        score: 0,
        maxScore: 0,
      };
      current.questionCount += item.questionCount;
      current.examCount += 1;
      current.score = (current.score || 0) + item.score;
      current.maxScore = (current.maxScore || 0) + item.maxScore;
      map.set(key, current);
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function ProfilePage() {
  const { handle = "" } = useParams();
  const { profile: me, refreshProfile } = useAuth();
  const [person, setPerson] = useState<UserProfile | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [friends, setFriends] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busyFriend, setBusyFriend] = useState(false);

  const isMe = Boolean(me && person && me.uid === person.uid);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const loaded = await getProfileByHandle(handle);
      setPerson(loaded);
      if (!loaded) {
        setLoading(false);
        return;
      }
      const [loadedExams, loadedAttempts, loadedFriends] = await Promise.all([
        loaded.role === "examiner"
          ? listOwnedExams(loaded.uid)
          : Promise.resolve([]),
        me?.uid === loaded.uid ? listStudentAttempts(loaded.uid) : Promise.resolve([]),
        getFriends(loaded, 8),
      ]);
      setExams(loadedExams);
      setAttempts(loadedAttempts);
      setFriends(loadedFriends);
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

  const friend = Boolean(me && person && me.friends.includes(person.uid));
  const subjects = useMemo(() => {
    if (person?.role === "examiner") {
      const map = new Map<string, SubjectSummary>();
      for (const exam of exams) {
        for (const subject of exam.subjects) {
          const key = subject.name.toLowerCase();
          const current = map.get(key) || {
            name: subject.name,
            questionCount: 0,
            examCount: 0,
          };
          current.questionCount += subject.questionCount;
          current.examCount += 1;
          map.set(key, current);
        }
      }
      return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
    }
    return subjectProgress(attempts);
  }, [person, exams, attempts]);

  async function handleCopy() {
    if (!person) return;
    const url = `${window.location.origin}/u/${person.handle}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionError("Browser tidak mengizinkan penyalinan otomatis.");
    }
  }

  async function handleFriend() {
    if (!me || !person) return;
    setBusyFriend(true);
    setActionError("");
    try {
      await toggleFriend(me.uid, person.uid, !friend);
      await refreshProfile();
      await load();
    } catch (friendError) {
      setActionError(friendlyError(friendError));
    } finally {
      setBusyFriend(false);
    }
  }

  if (loading) return <Loading label="Memuat profil…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!person) {
    return (
      <EmptyState title="Profil tidak ditemukan">
        Periksa kembali ID examiner atau teman. ID peka terhadap ejaan.
      </EmptyState>
    );
  }

  const average =
    person.stats.totalMax > 0
      ? Math.round((person.stats.totalScore / person.stats.totalMax) * 100)
      : 0;

  return (
    <div>
      <PageHeading
        title={isMe ? "Profil saya" : "Profil"}
        subtitle="ID profil dapat dibagikan untuk menemukan ujian dan hasil."
        actions={
          isMe ? (
            <Link className="button" to="/pengaturan">
              Pengaturan
            </Link>
          ) : null
        }
      />

      <div className="profile-layout">
        <div className="profile-main">
          <section className="panel">
            <div className="profile-head">
              <span className="avatar avatar-large">
                {person.photoURL ? (
                  <img
                    src={person.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  initials(person.displayName)
                )}
              </span>
              <div className="profile-head-main">
                <h2>{person.displayName}</h2>
                <p className="profile-handle">@{person.handle}</p>
                <p className="meta-line">
                  <span>{roleLabel(person.role)}</span>
                  <span>Bergabung {formatDate(person.createdAt)}</span>
                  <span>{person.friends.length} teman</span>
                </p>
                <p className="profile-bio">
                  {person.bio || "Belum ada bio."}
                </p>
              </div>
              <div className="profile-actions">
                <button
                  type="button"
                  className="button button-small"
                  onClick={handleCopy}
                >
                  {copied ? "Tersalin" : "Salin tautan ID"}
                </button>
                {!isMe ? (
                  <button
                    type="button"
                    className="button button-small"
                    onClick={handleFriend}
                    disabled={busyFriend}
                  >
                    {busyFriend
                      ? "Memproses…"
                      : friend
                        ? "Hapus teman"
                        : "Tambah teman"}
                  </button>
                ) : null}
              </div>
            </div>

            <div className="profile-stats">
              <div>
                <strong>{person.stats.attempts}</strong>
                <span>ujian selesai</span>
              </div>
              <div>
                <strong>{average}%</strong>
                <span>rata-rata nilai</span>
              </div>
              <div>
                <strong>{person.stats.lastPercentage ?? 0}%</strong>
                <span>nilai terakhir</span>
              </div>
              <div>
                <strong>{person.role === "examiner" ? exams.length : friends.length}</strong>
                <span>
                  {person.role === "examiner" ? "ujian dibuat" : "teman"}
                </span>
              </div>
            </div>

            {actionError ? (
              <div className="panel-body">
                <Notice kind="error">{actionError}</Notice>
              </div>
            ) : null}
          </section>

          {person.role === "examiner" ? (
            <>
              <section className="panel">
                <div className="panel-heading">
                  <h2>Mapel yang diujikan</h2>
                  <span className="panel-hint">{subjects.length} mapel</span>
                </div>
                <div className="panel-body">
                  <SubjectGrid subjects={subjects} />
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <h2>Ujian dari @{person.handle}</h2>
                  <span className="panel-hint">{exams.length} ujian</span>
                </div>
                <div className="panel-body">
                  {exams.length === 0 ? (
                    <EmptyState title="Belum ada ujian" />
                  ) : (
                    <ul className="exam-list">
                      {exams.map((exam) => (
                        <ExamRow
                          key={exam.id}
                          exam={exam}
                          owner={Boolean(me && me.uid === person.uid)}
                        />
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </>
          ) : (
            <section className="panel">
              <div className="panel-heading">
                <h2>Ringkasan belajar</h2>
              </div>
              <div className="panel-body">
                {isMe ? (
                  attempts.length === 0 ? (
                    <EmptyState title="Belum ada riwayat">
                      Kerjakan ujian dari beranda untuk mulai mengumpulkan
                      nilai.
                    </EmptyState>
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
                        {attempts.slice(0, 12).map((attempt) => (
                          <tr key={attempt.id}>
                            <td>{truncate(attempt.examTitle, 50)}</td>
                            <td>
                              {attempt.status === "graded"
                                ? `${attempt.score}/${attempt.maxScore} (${percentage(
                                    attempt.score || 0,
                                    attempt.maxScore,
                                  )}%)`
                                : "Sedang dikerjakan"}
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
                  )
                ) : (
                  <p className="muted">
                    Riwayat jawaban bersifat pribadi. Statistik di atas adalah
                    ringkasan yang dibagikan pemilik profil.
                  </p>
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="profile-side">
          <div className="side-card">
            <h2>ID profil</h2>
            <p className="profile-id-box">@{person.handle}</p>
            <p className="muted small">
              Buka <code>/u/{person.handle}</code> untuk melihat daftar ujian.
            </p>
          </div>

          <div className="side-card">
            <div className="side-card-head">
              <h2>Teman</h2>
              <span className="muted small">{person.friends.length}</span>
            </div>
            {friends.length === 0 ? (
              <p className="muted small">Belum ada teman yang ditampilkan.</p>
            ) : (
              <ul className="people-list">
                {friends.map((friendProfile) => (
                  <li key={friendProfile.uid}>
                    <Link to={`/u/${friendProfile.handle}`}>
                      <span className="avatar avatar-tiny">
                        {friendProfile.photoURL ? (
                          <img
                            src={friendProfile.photoURL}
                            alt=""
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          initials(friendProfile.displayName)
                        )}
                      </span>
                      <span>
                        <strong>{friendProfile.displayName}</strong>
                        <small>@{friendProfile.handle}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
