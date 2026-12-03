import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { createCollection, listOwnedExams } from "../lib/db";
import { friendlyError } from "../lib/errors";
import type { Exam } from "../types";
import { Notice } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";
import { useEffect } from "react";

export function CollectionEditorPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [exams, setExams] = useState<Exam[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile) return;
    listOwnedExams(profile.uid).then(setExams).catch(() => setExams([]));
  }, [profile]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    setBusy(true);
    setError("");
    try {
      const id = await createCollection(profile, {
        title,
        description,
        examIds: selected,
      });
      navigate(`/koleksi/${id}`);
    } catch (createError) {
      setError(friendlyError(createError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeading
        title="Buat koleksi"
        subtitle="Gabungkan beberapa set soal milikmu."
        actions={<Link className="button" to="/soal">Batal</Link>}
      />
      {error ? <Notice kind="error">{error}</Notice> : null}
      <form className="form-page stack collection-editor" onSubmit={submit}>
        <label className="field">
          <span>Judul koleksi</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={100}
            required
            disabled={busy}
            placeholder="Contoh: Persiapan Ujian"
          />
        </label>
        <label className="field">
          <span>Deskripsi (opsional)</span>
          <textarea
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={300}
            disabled={busy}
            placeholder="Tujuan koleksi."
          />
        </label>
        <div className="section-head">
          <h2>Pilih set soal</h2>
          <span className="muted small">{selected.length} dipilih</span>
        </div>
        {exams.length === 0 ? (
          <p className="empty-line">
            Belum ada set soal. <Link to="/buat-ujian">Buat soal dulu.</Link>
          </p>
        ) : (
          <div className="collection-checks">
            {exams.map((exam) => (
              <label className="checkbox-row" key={exam.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(exam.id)}
                  onChange={(event) =>
                    setSelected((current) =>
                      event.target.checked
                        ? [...current, exam.id]
                        : current.filter((id) => id !== exam.id),
                    )
                  }
                />
                <span>
                  {exam.title}{" "}
                  <small className="muted">({exam.questionCount} soal)</small>
                </span>
              </label>
            ))}
          </div>
        )}
        <div className="form-actions">
          <button
            type="submit"
            className="button button-primary"
            disabled={busy || !title.trim() || selected.length === 0}
          >
            {busy ? "Menyimpan…" : "Buat koleksi"}
          </button>
        </div>
      </form>
    </div>
  );
}
