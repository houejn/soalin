import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  addSubject,
  deleteExam,
  deleteQuestion,
  getExam,
  listExaminerAttempts,
  listQuestions,
  removeSubject,
  updateExamSettings,
} from "../lib/db";
import { friendlyError, logError } from "../lib/errors";
import {
  formatDate,
  formatDurationMinutes,
  percentage,
  truncate,
} from "../lib/format";
import type { Attempt, Exam, PublicQuestion } from "../types";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { PageHeading } from "../components/PageHeading";
import { RichText } from "../components/RichText";
import { TypeBadge } from "../components/TypeBadge";

type Tab = "soal" | "pengaturan" | "hasil";

export function ManageExamPage() {
  const { examId = "" } = useParams();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("soal");
  const [filterSubject, setFilterSubject] = useState("all");
  const [feedback, setFeedback] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<PublicQuestion | null>(null);
  const [deleteExamOpen, setDeleteExamOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("30");
  const [visibility, setVisibility] = useState<"public" | "unlisted">("public");
  const [newSubject, setNewSubject] = useState("");

  const isOwner = Boolean(profile && exam && profile.uid === exam.ownerUid);

  const load = useCallback(
    async (silent = false) => {
      if (!profile) return;
      if (!silent) setLoading(true);
      setError("");
      try {
        const loadedExam = await getExam(examId);
        setExam(loadedExam);
        if (loadedExam) {
          const [loadedQuestions, loadedAttempts] = await Promise.all([
            listQuestions(loadedExam.id),
            listExaminerAttempts(profile.uid),
          ]);
          setQuestions(loadedQuestions);
          setAttempts(
            loadedAttempts.filter((attempt) => attempt.examId === loadedExam.id),
          );
          setTitle(loadedExam.title);
          setDescription(loadedExam.description);
          setDuration(String(loadedExam.durationMinutes));
          setVisibility(loadedExam.visibility);
        }
      } catch (loadError) {
        logError("manage-exam", loadError);
        setError(friendlyError(loadError));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [examId, profile],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const filteredQuestions = useMemo(
    () =>
      filterSubject === "all"
        ? questions
        : questions.filter((question) => question.subjectId === filterSubject),
    [questions, filterSubject],
  );

  const gradedAttempts = useMemo(
    () => attempts.filter((attempt) => attempt.status === "graded"),
    [attempts],
  );

  async function handleSettings(event: FormEvent) {
    event.preventDefault();
    if (!exam || !profile) return;
    setBusy(true);
    setActionError("");
    setFeedback("");
    try {
      await updateExamSettings(exam.id, profile.uid, {
        title,
        description,
        durationMinutes: duration.trim() === "" ? 0 : Number(duration),
        visibility,
      });
      setFeedback("Pengaturan disimpan.");
      await load(true);
    } catch (saveError) {
      setActionError(friendlyError(saveError));
    } finally {
      setBusy(false);
    }
  }

  async function handleAddSubject(event: FormEvent) {
    event.preventDefault();
    if (!exam || !profile) return;
    setBusy(true);
    setActionError("");
    setFeedback("");
    try {
      await addSubject(exam.id, profile.uid, newSubject);
      setNewSubject("");
      setFeedback("Bagian/mapel ditambahkan.");
      await load(true);
    } catch (subjectError) {
      setActionError(friendlyError(subjectError));
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveSubject(subjectId: string) {
    if (!exam || !profile) return;
    setBusy(true);
    setActionError("");
    setFeedback("");
    try {
      await removeSubject(exam.id, profile.uid, subjectId);
      setFeedback("Bagian/mapel dihapus.");
      await load(true);
    } catch (subjectError) {
      setActionError(friendlyError(subjectError));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteQuestion() {
    if (!exam || !profile || !deleteTarget) return;
    setBusy(true);
    setActionError("");
    setFeedback("");
    try {
      await deleteQuestion(exam.id, profile.uid, deleteTarget);
      setDeleteTarget(null);
      setFeedback("Soal dihapus.");
      await load(true);
    } catch (deleteError) {
      setActionError(friendlyError(deleteError));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteExam() {
    if (!exam || !profile) return;
    setBusy(true);
    setActionError("");
    try {
      await deleteExam(exam.id, profile.uid);
      navigate("/", { replace: true });
    } catch (deleteError) {
      setActionError(friendlyError(deleteError));
      setDeleteExamOpen(false);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading label="Memuat halaman kelola…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!exam) return <EmptyState title="Ujian tidak ditemukan" />;
  if (!profile) return <Loading />;
  if (!isOwner) {
    return (
      <Notice kind="error" title="Bukan ujianmu">
        Halaman ini hanya untuk pembuat ujian.{" "}
        <Link to={`/ujian/${exam.id}`}>Kembali ke ujian</Link>.
      </Notice>
    );
  }

  return (
    <div>
      <Breadcrumbs
        items={[
          { label: "Beranda", to: "/" },
          { label: truncate(exam.title, 48), to: `/ujian/${exam.id}` },
          { label: "Kelola" },
        ]}
      />
      <PageHeading
        title={exam.title}
        subtitle={`${exam.questionCount} soal · ${exam.maxScore} poin · ${formatDurationMinutes(
          exam.durationMinutes,
        )}`}
        actions={
          <>
            <Link className="button button-primary" to={`/ujian/${exam.id}/tambah-soal`}>
              Tambah soal
            </Link>
            <Link className="button" to={`/ujian/${exam.id}`}>
              Lihat
            </Link>
            <button
              type="button"
              className="button button-quiet danger-link"
              onClick={() => setDeleteExamOpen(true)}
            >
              Hapus
            </button>
          </>
        }
      />

      {actionError ? <Notice kind="error">{actionError}</Notice> : null}
      {feedback ? <Notice kind="success">{feedback}</Notice> : null}

      <div className="segmented-control manage-tabs">
        <button
          type="button"
          className={tab === "soal" ? "active" : ""}
          onClick={() => setTab("soal")}
        >
          Soal ({questions.length})
        </button>
        <button
          type="button"
          className={tab === "pengaturan" ? "active" : ""}
          onClick={() => setTab("pengaturan")}
        >
          Bagian &amp; pengaturan
        </button>
        <button
          type="button"
          className={tab === "hasil" ? "active" : ""}
          onClick={() => setTab("hasil")}
        >
          Hasil ({gradedAttempts.length})
        </button>
      </div>

      {tab === "soal" ? (
        <section className="home-section">
          <div className="section-head">
            <h2>Daftar soal</h2>
            <label className="field field-inline compact-field">
              <span>Bagian</span>
              <select
                value={filterSubject}
                onChange={(event) => setFilterSubject(event.target.value)}
              >
                <option value="all">Semua</option>
                {exam.subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {filteredQuestions.length === 0 ? (
            <EmptyState title="Belum ada soal">
              Tambahkan soal lewat halaman tambah soal.
            </EmptyState>
          ) : (
            <div className="table-scroll">
              <table className="table table-compact">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Jenis</th>
                    <th>Bagian</th>
                    <th>Soal</th>
                    <th>Poin</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filteredQuestions.map((question) => (
                    <tr key={question.id}>
                      <td>{question.order}</td>
                      <td>
                        <TypeBadge type={question.type} />
                      </td>
                      <td>{question.subjectName}</td>
                      <td>
                        <RichText text={question.prompt} inline />
                      </td>
                      <td>{question.points}</td>
                      <td>
                        <button
                          type="button"
                          className="link-button danger-link"
                          onClick={() => setDeleteTarget(question)}
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {tab === "pengaturan" ? (
        <div className="settings-layout">
          <section className="form-page">
            <div className="form-section">
              <div className="section-head">
                <h2>Bagian &amp; mapel</h2>
                <span className="muted small">{exam.subjects.length} bagian</span>
              </div>
              <table className="table table-compact">
                <thead>
                  <tr>
                    <th>Bagian / mapel</th>
                    <th>Soal</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {exam.subjects.map((subject) => (
                    <tr key={subject.id}>
                      <td>{subject.name}</td>
                      <td>{subject.questionCount}</td>
                      <td>
                        <button
                          type="button"
                          className="link-button danger-link"
                          onClick={() => void handleRemoveSubject(subject.id)}
                          disabled={busy || subject.questionCount > 0}
                          title={
                            subject.questionCount > 0
                              ? "Hapus soal pada bagian ini terlebih dahulu"
                              : "Hapus bagian"
                          }
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <form className="inline-form" onSubmit={handleAddSubject}>
                <label className="field">
                  <span>Tambah bagian/mapel</span>
                  <input
                    value={newSubject}
                    onChange={(event) => setNewSubject(event.target.value)}
                    placeholder="Contoh: Bahasa Arab"
                    maxLength={60}
                    disabled={busy}
                  />
                </label>
                <button
                  type="submit"
                  className="button button-small"
                  disabled={busy || !newSubject.trim()}
                >
                  Tambah
                </button>
              </form>
            </div>

            <form className="form-section stack" onSubmit={handleSettings}>
              <h2>Pengaturan ujian</h2>
              <label className="field">
                <span>Judul</span>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={100}
                  required
                  disabled={busy}
                />
              </label>
              <label className="field">
                <span>Deskripsi</span>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={500}
                  disabled={busy}
                />
              </label>
              <div className="form-grid">
                <label className="field">
                  <span>Durasi (menit)</span>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={duration}
                    onChange={(event) => setDuration(event.target.value)}
                    disabled={busy}
                  />
                </label>
                <label className="field">
                  <span>Visibilitas</span>
                  <select
                    value={visibility}
                    onChange={(event) =>
                      setVisibility(event.target.value as "public" | "unlisted")
                    }
                    disabled={busy}
                  >
                    <option value="public">Publik</option>
                    <option value="unlisted">Tautan saja</option>
                  </select>
                </label>
              </div>
              <div className="form-actions">
                <button type="submit" className="button button-primary" disabled={busy}>
                  Simpan pengaturan
                </button>
              </div>
            </form>
          </section>

          <aside className="help-panel">
            <h2>Tautan</h2>
            <p className="small muted">
              Ujian dapat dibuka lewat tautan ini. jika “Tautan saja”, ujian
              tidak muncul di daftar publik.
            </p>
            <button
              type="button"
              className="button button-small button-block"
              onClick={() => {
                void navigator.clipboard?.writeText(
                  `${window.location.origin}/ujian/${exam.id}`,
                );
              }}
            >
              Salin tautan ujian
            </button>
            <p className="small muted">Dibuat {formatDate(exam.createdAt)}.</p>
          </aside>
        </div>
      ) : null}

      {tab === "hasil" ? (
        <section className="home-section">
          <div className="section-head">
            <h2>Hasil pengerjaan</h2>
            <span className="muted small">
              {attempts.length} percobaan · {gradedAttempts.length} dinilai
            </span>
          </div>
          {attempts.length === 0 ? (
            <EmptyState title="Belum ada yang mengerjakan">
              Bagikan tautan ujian. Hasil akan muncul di sini.
            </EmptyState>
          ) : (
            <div className="table-scroll">
              <table className="table table-compact">
                <thead>
                  <tr>
                    <th>Pengguna</th>
                    <th>Status</th>
                    <th>Nilai</th>
                    <th>Mulai</th>
                    <th>Selesai</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {attempts.map((attempt) => (
                    <tr key={attempt.id}>
                      <td>
                        <Link to={`/u/${attempt.studentHandle}`}>
                          {attempt.studentName}
                        </Link>
                      </td>
                      <td>
                        {attempt.status === "graded"
                          ? "Dinilai"
                          : attempt.status === "grading"
                            ? "Sedang dinilai"
                            : "Dikerjakan"}
                      </td>
                      <td>
                        {attempt.status === "graded"
                          ? `${attempt.score}/${attempt.maxScore} (${percentage(
                              attempt.score || 0,
                              attempt.maxScore,
                            )}%)`
                          : "—"}
                      </td>
                      <td>{formatDate(attempt.startedAt)}</td>
                      <td>{formatDate(attempt.gradedAt)}</td>
                      <td>
                        {attempt.status === "graded" ? (
                          <Link className="small" to={`/hasil/${attempt.id}`}>
                            Lihat
                          </Link>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      <Modal
        open={Boolean(deleteTarget)}
        title="Hapus soal?"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <button
              type="button"
              className="button"
              onClick={() => setDeleteTarget(null)}
              disabled={busy}
            >
              Batal
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={handleDeleteQuestion}
              disabled={busy}
            >
              Hapus soal
            </button>
          </>
        }
      >
        <p>Soal dan kuncinya akan dihapus. Hasil yang sudah dinilai tetap ada.</p>
        <blockquote>{deleteTarget?.prompt}</blockquote>
      </Modal>

      <Modal
        open={deleteExamOpen}
        title="Hapus ujian?"
        onClose={() => setDeleteExamOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="button"
              onClick={() => setDeleteExamOpen(false)}
              disabled={busy}
            >
              Batal
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={handleDeleteExam}
              disabled={busy}
            >
              Hapus ujian
            </button>
          </>
        }
      >
        <p>Semua soal dan kunci ujian ini dihapus. Tindakan ini tidak bisa dibatalkan.</p>
      </Modal>
    </div>
  );
}
