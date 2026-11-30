import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { createExam } from "../lib/db";
import { friendlyError } from "../lib/errors";
import type { UserProfile } from "../types";
import { InlineError } from "./Feedback";

export function ExamCreateForm({ profile }: { profile: UserProfile }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjects, setSubjects] = useState("");
  const [duration, setDuration] = useState(30);
  const [visibility, setVisibility] = useState<"public" | "unlisted">("public");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const examId = await createExam(profile, {
        title,
        description,
        subjectNames: subjects
          .split(/[\n,;]+/)
          .map((item) => item.trim())
          .filter(Boolean),
        durationMinutes: Number(duration) || 0,
        visibility,
      });
      navigate(`/ujian/${examId}/kelola`);
    } catch (submitError) {
      setError(friendlyError(submitError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={handleSubmit}>
      <label className="field">
        <span>Judul ujian</span>
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Contoh: Asesmen Tengah Semester Ganjil"
          maxLength={100}
          required
          disabled={busy}
        />
      </label>
      <label className="field">
        <span>Mapel dalam ujian</span>
        <input
          type="text"
          value={subjects}
          onChange={(event) => setSubjects(event.target.value)}
          placeholder="Matematika, IPA, Bahasa Indonesia"
          required
          disabled={busy}
        />
        <span className="field-hint">
          Pisahkan dengan koma. Satu ujian boleh berisi beberapa mapel.
        </span>
      </label>
      <div className="form-grid">
        <label className="field">
          <span>Durasi (menit)</span>
          <input
            type="number"
            min={0}
            max={300}
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
            disabled={busy}
          />
          <span className="field-hint">0 = tanpa batas waktu.</span>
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
            <option value="public">Publik — muncul di pencarian</option>
            <option value="unlisted">Tautan saja — dari profil</option>
          </select>
        </label>
      </div>
      <label className="field">
        <span>Deskripsi (opsional)</span>
        <textarea
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={500}
          placeholder="Petunjuk singkat atau cakupan materi."
          disabled={busy}
        />
      </label>
      <InlineError>{error}</InlineError>
      <div className="form-actions">
        <button
          type="submit"
          className="button button-primary"
          disabled={busy}
        >
          {busy ? "Membuat…" : "Buat ujian dan lanjut ke kelola"}
        </button>
      </div>
    </form>
  );
}
