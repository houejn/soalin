import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getFriends,
  listExaminerAttempts,
  listOwnedExams,
  listPublicExams,
  listStudentAttempts,
} from "../lib/db";
import {
  formatDate,
  initials,
  percentage,
  roleLabel,
  truncate,
} from "../lib/format";
import { logError } from "../lib/errors";
import type { Attempt, Exam, UserProfile } from "../types";
import { ExamRow } from "../components/ExamRow";
import { ExamCreateForm } from "../components/ExamCreateForm";
import { QuestionImportForm } from "../components/QuestionImportForm";
import {
  EmptyState,
  ErrorState,
  Loading,
  Notice,
} from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";
import {
  SubjectGrid,
  type SubjectSummary,
} from "../components/SubjectGrid";

function aggregateSubjects(
  exams: Exam[],
  attempts: Attempt[],
): SubjectSummary[] {
  const map = new Map<string, SubjectSummary>();
  for (const exam of exams) {
    for (const subject of exam.subjects) {
      const key = subject.name.toLowerCase();
      const current = map.get(key) || {
        name: subject.name,
        questionCount: 0,
        examCount: 0,
        score: 0,
        maxScore: 0,
      };
      current.questionCount += subject.questionCount;
      current.examCount += 1;
      map.set(key, current);
    }
  }
  for (const attempt of attempts) {
    if (attempt.status !== "graded") continue;
    for (const item of attempt.subjectScores || []) {
      const key = item.subjectName.toLowerCase();
      const current = map.get(key);
      if (!current) continue;
      current.score = (current.score || 0) + item.score;
      current.maxScore = (current.maxScore || 0) + item.maxScore;
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function latestAttemptsByExam(attempts: Attempt[]) {
  const map = new Map<string, Attempt>();
  for (const attempt of attempts) {
    const current = map.get(attempt.examId);
    const currentTime = current?.startedAt?.toMillis?.() || 0;
    const attemptTime = attempt.startedAt?.toMillis?.() || 0;
    if (!current || attemptTime > currentTime) {
      map.set(attempt.examId, attempt);
    }
  }
  return map;
}

export function HomePage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [teacherAttempts, setTeacherAttempts] = useState<Attempt[]>([]);
  const [friends, setFriends] = useState<UserProfile[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const isExaminer = profile?.role === "examiner";

  const load = useCallback(async (silent = false) => {
    if (!profile) return;
    if (!silent) setLoading(true);
    setError("");
    try {
      const [loadedExams, loadedAttempts, loadedTeacherAttempts, loadedFriends] =
        await Promise.all([
          isExaminer
            ? listOwnedExams(profile.uid)
            : listPublicExams(),
          listStudentAttempts(profile.uid),
          isExaminer ? listExaminerAttempts(profile.uid) : Promise.resolve([]),
          getFriends(profile, 8),
        ]);
      setExams(loadedExams);
      setAttempts(loadedAttempts);
      setTeacherAttempts(loadedTeacherAttempts);
      setFriends(loadedFriends);
      setSelectedExamId((current) => {
        if (current && loadedExams.some((exam) => exam.id === current)) {
          return current;
        }
        return loadedExams[0]?.id || "";
      });
    } catch (loadError) {
      logError("home", loadError);
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Beranda belum dapat dimuat.",
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, [profile, isExaminer]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (loading || !location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    target?.scrollIntoView({ behavior: "auto", block: "start" });
  }, [loading, location.hash]);

  const selectedExam = exams.find((exam) => exam.id === selectedExamId);
  const subjects = useMemo(
    () => aggregateSubjects(exams, attempts),
    [exams, attempts],
  );
  const latest = useMemo(() => latestAttemptsByExam(attempts), [attempts]);
  const inProgress = attempts.filter((attempt) => attempt.status === "in_progress");
  const completed = attempts.filter((attempt) => attempt.status === "graded");
  const gradedTeacher = teacherAttempts.filter(
    (attempt) => attempt.status === "graded",
  );

  const sortedExams = useMemo(() => {
    if (isExaminer) return exams;
    return [...exams].sort((a, b) => {
      const rank = (exam: Exam) => {
        const attempt = latest.get(exam.id);
        if (attempt?.status === "in_progress") return 0;
        if (!attempt) return 1;
        return 2;
      };
      return rank(a) - rank(b) || a.title.localeCompare(b.title);
    });
  }, [exams, isExaminer, latest]);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    navigate(`/cari?q=${encodeURIComponent(query.trim())}`);
  }

  if (!profile) return <Loading />;
  if (loading) return <Loading label="Memuat beranda…" />;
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
        title={isExaminer ? "Beranda examiner" : "Beranda murid"}
        subtitle={
          isExaminer
            ? "Buat ujian, tambahkan soal, dan pantau hasil murid."
            : "Pilih ujian, kerjakan soal, lalu tinjau skor dan umpan balik."
        }
      />

      <form className="home-search" onSubmit={handleSearch} role="search">
        <label className="sr-only" htmlFor="home-search">
          Cari ujian, mapel, atau profil
        </label>
        <input
          id="home-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari judul ujian, mapel, ID examiner, atau nama teman…"
        />
        <button type="submit" className="button button-primary">
          Cari
        </button>
      </form>

      <div className="home-layout">
        <div className="home-main">
          {isExaminer ? (
            <>
              <section className="panel" id="tambah-soal">
                <div className="panel-heading">
                  <h2>Tambah soal</h2>
                  <span className="panel-hint">
                    JSON · semua jenis soal
                  </span>
                </div>
                <div className="panel-body">
                  {exams.length === 0 ? (
                    <EmptyState title="Buat ujian dulu">
                      Tambah soal membutuhkan ujian dan mapel. Buat ujian
                      pertama pada panel di bawah.
                    </EmptyState>
                  ) : (
                    <>
                      <label className="field field-inline">
                        <span>Ujian</span>
                        <select
                          value={selectedExamId}
                          onChange={(event) =>
                            setSelectedExamId(event.target.value)
                          }
                        >
                          {exams.map((exam) => (
                            <option key={exam.id} value={exam.id}>
                              {exam.title} ({exam.questionCount} soal)
                            </option>
                          ))}
                        </select>
                      </label>
                      {selectedExam ? (
                        <QuestionImportForm
                          key={selectedExam.id}
                          exam={selectedExam}
                          profile={profile}
                          onAdded={() => load(true)}
                          compact
                        />
                      ) : null}
                    </>
                  )}
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <h2>Mapel saya</h2>
                  <span className="panel-hint">
                    {subjects.length} mapel
                  </span>
                </div>
                <div className="panel-body">
                  <SubjectGrid subjects={subjects} />
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <h2>Ujian saya</h2>
                  <span className="panel-hint">{exams.length} ujian</span>
                </div>
                <div className="panel-body">
                  {exams.length === 0 ? (
                    <EmptyState title="Belum ada ujian" />
                  ) : (
                    <ul className="exam-list">
                      {exams.map((exam) => (
                        <ExamRow key={exam.id} exam={exam} owner />
                      ))}
                    </ul>
                  )}
                </div>
              </section>

              <section className="panel" id="buat-ujian">
                <div className="panel-heading">
                  <h2>Buat ujian baru</h2>
                </div>
                <div className="panel-body">
                  <ExamCreateForm profile={profile} />
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <h2>Hasil murid terbaru</h2>
                  <Link className="small" to="/cari?q=">
                    Cari murid
                  </Link>
                </div>
                <div className="panel-body">
                  {gradedTeacher.length === 0 ? (
                    <EmptyState title="Belum ada hasil">
                      Hasil muncul setelah murid mengirim ujian buatanmu.
                    </EmptyState>
                  ) : (
                    <table className="table table-compact">
                      <thead>
                        <tr>
                          <th>Murid</th>
                          <th>Ujian</th>
                          <th>Nilai</th>
                          <th>Tanggal</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {gradedTeacher.slice(0, 8).map((attempt) => (
                          <tr key={attempt.id}>
                            <td>
                              <Link to={`/u/${attempt.studentHandle}`}>
                                {attempt.studentName}
                              </Link>
                            </td>
                            <td>{truncate(attempt.examTitle, 44)}</td>
                            <td>
                              {attempt.score}/{attempt.maxScore} (
                              {percentage(
                                attempt.score || 0,
                                attempt.maxScore,
                              )}
                              %)
                            </td>
                            <td>{formatDate(attempt.gradedAt)}</td>
                            <td>
                              <Link
                                className="small"
                                to={`/hasil/${attempt.id}`}
                              >
                                Lihat
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </section>
            </>
          ) : (
            <>
              {inProgress.length > 0 ? (
                <section className="panel">
                  <div className="panel-heading">
                    <h2>Lanjutkan ujian</h2>
                    <span className="panel-hint">
                      {inProgress.length} belum selesai
                    </span>
                  </div>
                  <div className="panel-body">
                    <ul className="exam-list">
                      {inProgress.map((attempt) => (
                        <li className="exam-row" key={attempt.id}>
                          <div className="exam-row-main">
                            <h3>
                              <Link to={`/kerjakan/${attempt.id}`}>
                                {attempt.examTitle}
                              </Link>
                            </h3>
                            <p className="meta-line">
                              <span>{attempt.examOwnerName}</span>
                              <span>
                                {Object.keys(attempt.answers || {}).length}/
                                {attempt.questionCount} terjawab
                              </span>
                              <span>{formatDate(attempt.startedAt)}</span>
                            </p>
                          </div>
                          <div className="exam-row-actions">
                            <Link
                              className="button button-primary button-small"
                              to={`/kerjakan/${attempt.id}`}
                            >
                              Lanjutkan
                            </Link>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              ) : null}

              <section className="panel">
                <div className="panel-heading">
                  <h2>Ujian tersedia</h2>
                  <span className="panel-hint">
                    {sortedExams.length} publik
                  </span>
                </div>
                <div className="panel-body">
                  {sortedExams.length === 0 ? (
                    <EmptyState title="Belum ada ujian publik">
                      Minta ID examiner, lalu buka profilnya. Ujian yang
                      dibagikan lewat tautan juga bisa dibuka dari profil.
                    </EmptyState>
                  ) : (
                    <ul className="exam-list">
                      {sortedExams.map((exam) => (
                        <ExamRow
                          key={exam.id}
                          exam={exam}
                          attempt={latest.get(exam.id)}
                        />
                      ))}
                    </ul>
                  )}
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <h2>Mapel tersedia</h2>
                  <span className="panel-hint">{subjects.length} mapel</span>
                </div>
                <div className="panel-body">
                  <SubjectGrid subjects={subjects} />
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <h2>Riwayat nilai</h2>
                  <span className="panel-hint">
                    {completed.length} selesai
                  </span>
                </div>
                <div className="panel-body">
                  {completed.length === 0 ? (
                    <EmptyState title="Belum ada hasil" />
                  ) : (
                    <table className="table table-compact">
                      <thead>
                        <tr>
                          <th>Ujian</th>
                          <th>Examiner</th>
                          <th>Nilai</th>
                          <th>Tanggal</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {completed.slice(0, 10).map((attempt) => (
                          <tr key={attempt.id}>
                            <td>{truncate(attempt.examTitle, 48)}</td>
                            <td>
                              <Link to={`/u/${attempt.examOwnerHandle}`}>
                                {attempt.examOwnerName}
                              </Link>
                            </td>
                            <td>
                              {attempt.score}/{attempt.maxScore} (
                              {attempt.percentage || 0}%)
                            </td>
                            <td>{formatDate(attempt.gradedAt)}</td>
                            <td>
                              <Link
                                className="small"
                                to={`/hasil/${attempt.id}`}
                              >
                                Lihat
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </section>
            </>
          )}
        </div>

        <aside className="home-side">
          <div className="side-card">
            <div className="side-profile">
              <span className="avatar">
                {profile.photoURL ? (
                  <img
                    src={profile.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  initials(profile.displayName)
                )}
              </span>
              <div>
                <strong>{profile.displayName}</strong>
                <div className="muted small">@{profile.handle}</div>
                <div className="small">{roleLabel(profile.role)}</div>
              </div>
            </div>
            <p className="profile-bio">
              {profile.bio || "Belum ada bio."}
            </p>
            <div className="profile-stats compact-stats">
              <div>
                <strong>{profile.stats.attempts}</strong>
                <span>ujian dikerjakan</span>
              </div>
              <div>
                <strong>
                  {profile.stats.totalMax > 0
                    ? Math.round(
                        (profile.stats.totalScore / profile.stats.totalMax) *
                          100,
                      )
                    : 0}
                  %
                </strong>
                <span>rata-rata</span>
              </div>
            </div>
            <Link className="button button-small button-block" to={`/u/${profile.handle}`}>
              Lihat profil
            </Link>
          </div>

          <div className="side-card">
            <div className="side-card-head">
              <h2>Teman</h2>
              <Link className="small" to="/cari">
                Cari
              </Link>
            </div>
            {friends.length === 0 ? (
              <p className="muted small">
                Belum ada teman. Cari nama atau ID di halaman pencarian.
              </p>
            ) : (
              <ul className="people-list">
                {friends.map((friend) => (
                  <li key={friend.uid}>
                    <Link to={`/u/${friend.handle}`}>
                      <span className="avatar avatar-tiny">
                        {friend.photoURL ? (
                          <img
                            src={friend.photoURL}
                            alt=""
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          initials(friend.displayName)
                        )}
                      </span>
                      <span>
                        <strong>{friend.displayName}</strong>
                        <small>
                          @{friend.handle} · {roleLabel(friend.role)}
                        </small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="side-card">
            <h2>Pintasan</h2>
            <ul className="plain-links">
              <li>
                <Link to="/cari?q=">Cari ujian &amp; profil</Link>
              </li>
              <li>
                <Link to="/pengaturan">Pengaturan profil</Link>
              </li>
              {isExaminer ? (
                <li>
                  <Link to="/#buat-ujian">Buat ujian</Link>
                </li>
              ) : null}
            </ul>
          </div>

          {teacherAttempts.length > 0 && isExaminer ? (
            <div className="side-card">
              <h2>Aktivitas terbaru</h2>
              <ul className="activity-list">
                {teacherAttempts.slice(0, 5).map((attempt) => (
                  <li key={attempt.id}>
                    <Link to={`/hasil/${attempt.id}`}>
                      {attempt.studentName}
                    </Link>{" "}
                    mengerjakan{" "}
                    <span className="muted">
                      {truncate(attempt.examTitle, 40)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>

      {isExaminer && exams.length === 0 ? (
        <Notice kind="info" title="Mulai dari sini">
          Buat ujian pertama, tentukan mapel, lalu tambahkan soal lewat JSON.
          Setelah itu bagikan ID profilmu ke murid.
        </Notice>
      ) : null}
    </div>
  );
}
