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
import {
  EmptyState,
  ErrorState,
  Loading,
  Notice,
} from "../components/Feedback";
import { Modal } from "../components/Modal";
import { PageHeading } from "../components/PageHeading";
import { QuestionImportForm } from "../components/QuestionImportForm";
import { TypeBadge } from "../components/TypeBadge";

export function ManageExamPage() {
  const { examId = "" } = useParams();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"soal" | "pengaturan" | "hasil">("soal");
  const [filterSubject, setFilterSubject] = useState("all");
  const [feedback, setFeedback] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<PublicQuestion | null>(null);
  const [deleteExamOpen, setDeleteExamOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState(30);
  const [visibility, setVisibility] = useState<"public" | "unlisted">("public");
  const [newSubject, setNewSubject] = useState("");

  const isOwner = Boolean(profile && exam && profile.uid === exam.ownerUid);

  const load = useCallback(async (silent = false) => {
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
        setDuration(loadedExam.durationMinutes);
        setVisibility(loadedExam.visibility);
      }
    } catch (loadError) {
      logError("manage-exam", loadError);
      setError(friendlyError(loadError));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [examId, profile]);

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
        durationMinutes: duration,
        visibility,
      });
      setFeedback("Pengaturan ujian disimpan.");
      await load();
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
      setFeedback("Mapel ditambahkan.");
      await load();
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
      setFeedback("Mapel dihapus.");
      await load();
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
      await load();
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
  if (!exam) {
    return (
      <EmptyState title="Ujian tidak ditemukan">
        Mungkin ujian sudah dihapus.
      </EmptyState>
    );
  }
  if (!profile) return <Loading />;
  if (!isOwner) {
    return (
      <Notice kind="error" title="Bukan ujianmu">
        Halaman kelola hanya dapat dibuka oleh examiner pembuat ujian.{" "}
        <Link to={`/ujian/${exam.id}`}>Kembali ke ujian</Link>.
      </Notice>
    );
  }

  return (
    <div>
      <Breadcrumbs
        items={[
          { label: "Beranda", to: "/" },
          { label: truncate(exam.title, 50), to: `/ujian/${exam.id}` },
          { label: "Kelola" },
        ]}
      />
      <PageHeading
        title={`Kelola: ${exam.title}`}
        subtitle={`${exam.questionCount} soal · ${exam.maxScore} poin · ${formatDurationMinutes(
          exam.durationMinutes,
        )}`}
        actions={
          <>
            <Link className="button" to={`/ujian/${exam.id}`}>
              Lihat sebagai peserta
            </Link>
            <button
              type="button"
              className="button button-danger"
              onClick={() => setDeleteExamOpen(true)}
            >
              Hapus ujian
            </button>
          </>
        }
      />

      {actionError ? <Notice kind="error">{actionError}</Notice> : null}
      {feedback ? <Notice kind="success">{feedback}</Notice> : null}

      <div className="tabs" role="tablist" aria-label="Bagian kelola">
        <button
          type="button"
          className={tab === "soal" ? "active" : ""}
          onClick={() => setTab("soal")}
          role="tab"
          aria-selected={tab === "soal"}
        >
          Soal &amp; tambah soal
        </button>
        <button
          type="button"
          className={tab === "pengaturan" ? "active" : ""}
          onClick={() => setTab("pengaturan")}
          role="tab"
          aria-selected={tab === "pengaturan"}
        >
          Mapel &amp; pengaturan
        </button>
        <button
          type="button"
          className={tab === "hasil" ? "active" : ""}
          onClick={() => setTab("hasil")}
          role="tab"
          aria-selected={tab === "hasil"}
        >
          Hasil murid ({gradedAttempts.length})
        </button>
      </div>

      {tab === "soal" ? (
        <div className="manage-layout">
          <div className="manage-main">
            <section className="panel">
              <div className="panel-heading">
                <h2>Daftar soal</h2>
                <span className="panel-hint">{questions.length} soal</span>
              </div>
              <div className="panel-body">
                <div className="form-actions form-actions-between">
                  <label className="field field-inline">
                    <span>Filter mapel</span>
                    <select
                      value={filterSubject}
                      onChange={(event) => setFilterSubject(event.target.value)}
                    >
                      <option value="all">Semua mapel</option>
                      {exam.subjects.map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span className="muted small">
                    Terlihat {filteredQuestions.length} dari {questions.length}
                  </span>
                </div>

                {filteredQuestions.length === 0 ? (
                  <EmptyState title="Belum ada soal pada filter ini">
                    Tambahkan soal lewat form di samping.
                  </EmptyState>
                ) : (
                  <div className="table-scroll">
                    <table className="table table-compact">
                      <thead>
                        <tr>
                          <th>No.</th>
                          <th>Jenis</th>
                          <th>Mapel</th>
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
                            <td>{truncate(question.prompt, 90)}</td>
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
              </div>
            </section>
          </div>

          <aside className="manage-side">
            <section className="panel">
              <div className="panel-heading">
                <h2>Tambah soal</h2>
              </div>
              <div className="panel-body">
                <QuestionImportForm
                  key={exam.id}
                  exam={exam}
                  profile={profile}
                  onAdded={() => load(true)}
                />
              </div>
            </section>
          </aside>
        </div>
      ) : null}

      {tab === "pengaturan" ? (
        <div className="manage-layout">
          <div className="manage-main">
            <section className="panel">
              <div className="panel-heading">
                <h2>Mapel</h2>
                <span className="panel-hint">
                  {exam.subjects.length} mapel
                </span>
              </div>
              <div className="panel-body">
                <table className="table table-compact">
                  <thead>
                    <tr>
                      <th>Mapel</th>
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
                            onClick={() => handleRemoveSubject(subject.id)}
                            disabled={busy || subject.questionCount > 0}
                            title={
                              subject.questionCount > 0
                                ? "Hapus soal pada mapel ini terlebih dahulu"
                                : "Hapus mapel"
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
                  <label className="field field-inline">
                    <span>Tambah mapel</span>
                    <input
                      type="text"
                      value={newSubject}
                      onChange={(event) => setNewSubject(event.target.value)}
                      placeholder="Contoh: Matematika"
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
            </section>

            <section className="panel">
              <div className="panel-heading">
                <h2>Pengaturan ujian</h2>
              </div>
              <form className="panel-body stack" onSubmit={handleSettings}>
                <label className="field">
                  <span>Judul</span>
                  <input
                    type="text"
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
                      onChange={(event) =>
                        setDuration(Number(event.target.value))
                      }
                      disabled={busy}
                    />
                  </label>
                  <label className="field">
                    <span>Visibilitas</span>
                    <select
                      value={visibility}
                      onChange={(event) =>
                        setVisibility(
                          event.target.value as "public" | "unlisted",
                        )
                      }
                      disabled={busy}
                    >
                      <option value="public">Publik</option>
                      <option value="unlisted">Tautan saja</option>
                    </select>
                  </label>
                </div>
                <div className="form-actions">
                  <button
                    type="submit"
                    className="button button-primary"
                    disabled={busy}
                  >
                    {busy ? "Menyimpan…" : "Simpan pengaturan"}
                  </button>
                </div>
              </form>
            </section>
          </div>

          <aside className="manage-side">
            <div className="side-card">
              <h2>Tautan</h2>
              <p className="small muted">
                Halaman ujian: <code>/ujian/{exam.id}</code>
              </p>
              <p className="small muted">
                Profil examiner: <code>@{profile.handle}</code>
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
            </div>
            <div className="side-card">
              <h2>Dibuat</h2>
              <p className="small muted">
                {formatDate(exam.createdAt)} · {exam.questionCount} soal ·{" "}
                {exam.maxScore} poin
              </p>
              <Link className="button button-small button-block" to={`/u/${profile.handle}`}>
                Buka profil publik
              </Link>
            </div>
          </aside>
        </div>
      ) : null}

      {tab === "hasil" ? (
        <section className="panel">
          <div className="panel-heading">
            <h2>Hasil murid</h2>
            <span className="panel-hint">
              {attempts.length} percobaan · {gradedAttempts.length} dinilai
            </span>
          </div>
          <div className="panel-body">
            {attempts.length === 0 ? (
              <EmptyState title="Belum ada murid mengerjakan">
                Bagikan tautan ujian atau ID profilmu. Hasil akan muncul di
                sini setelah murid mengirim jawaban.
              </EmptyState>
            ) : (
              <table className="table table-compact">
                <thead>
                  <tr>
                    <th>Murid</th>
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
                          : "Sedang dikerjakan"}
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
                          <Link
                            className="small"
                            to={`/hasil/${attempt.id}`}
                          >
                            Lihat
                          </Link>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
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
              {busy ? "Menghapus…" : "Hapus soal"}
            </button>
          </>
        }
      >
        <p>
          Soal berikut akan dihapus dari ujian beserta kuncinya. Hasil murid yang
          sudah dinilai tetap menyimpan salinan soal.
        </p>
        <blockquote>{deleteTarget?.prompt}</blockquote>
      </Modal>

      <Modal
        open={deleteExamOpen}
        title="Hapus seluruh ujian?"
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
              {busy ? "Menghapus…" : "Hapus ujian"}
            </button>
          </>
        }
      >
        <p>
          Semua soal dan kunci pada ujian ini akan dihapus. Tindakan ini tidak
          dapat dibatalkan. Riwayat hasil murid tetap tersimpan.
        </p>
      </Modal>
    </div>
  );
}
