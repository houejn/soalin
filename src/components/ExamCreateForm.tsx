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
  const [duration, setDuration] = useState("30");
  const [visibility, setVisibility] = useState<"public" | "unlisted">("unlisted");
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
        durationMinutes: duration.trim() === "" ? 0 : Number(duration),
        visibility,
      });
      navigate(`/ujian/${examId}/tambah-soal`);
    } catch (submitError) {
      setError(friendlyError(submitError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-page stack" onSubmit={handleSubmit}>
      <label className="field">
        <span>Judul</span>
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Contoh: Latihan Aljabar"
          maxLength={100}
          required
          disabled={busy}
        />
      </label>
      <label className="field">
        <span>Deskripsi (opsional)</span>
        <textarea
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={500}
          placeholder="Keterangan singkat."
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
          <span className="field-hint">Kosong = tanpa batas.</span>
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
            <option value="unlisted">Tautan saja</option>
            <option value="public">Publik</option>
          </select>
        </label>
      </div>

      <InlineError>{error}</InlineError>
      <div className="form-actions">
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Membuat…" : "Buat & lanjut tambah soal"}
        </button>
      </div>
    </form>
  );
}
