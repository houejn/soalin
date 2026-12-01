import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { createExam } from "../lib/db";
import { friendlyError } from "../lib/errors";
import type { ExamMode, UserProfile } from "../types";
import { InlineError } from "./Feedback";

export function ExamCreateForm({ profile }: { profile: UserProfile }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState<ExamMode>("single");
  const [singleSubject, setSingleSubject] = useState("");
  const [groupSubjects, setGroupSubjects] = useState(["", ""]);
  const [duration, setDuration] = useState("30");
  const [visibility, setVisibility] = useState<"public" | "unlisted">("public");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function updateGroup(index: number, value: string) {
    setGroupSubjects((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? value : item)),
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const subjectNames =
        mode === "single"
          ? [singleSubject]
          : groupSubjects.map((name) => name.trim()).filter(Boolean);
      const examId = await createExam(profile, {
        title,
        description,
        mode,
        subjectNames,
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
      <div className="form-section">
        <label className="field">
          <span>Judul ujian</span>
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Contoh: Asesmen Tengah Semester"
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
            placeholder="Cakupan materi atau petunjuk singkat."
            disabled={busy}
          />
        </label>
      </div>

      <div className="form-section">
        <h2>Struktur ujian</h2>
        <div className="choice-row">
          <button
            type="button"
            className={`choice-card${mode === "single" ? " active" : ""}`}
            onClick={() => setMode("single")}
          >
            <strong>Satu mapel</strong>
            <span>Satu ujian untuk satu mata pelajaran.</span>
          </button>
          <button
            type="button"
            className={`choice-card${mode === "grouped" ? " active" : ""}`}
            onClick={() => setMode("grouped")}
          >
            <strong>Beberapa bagian</strong>
            <span>Setiap bagian punya satu mapel dan soal sendiri.</span>
          </button>
        </div>

        {mode === "single" ? (
          <label className="field">
            <span>Mata pelajaran</span>
            <input
              value={singleSubject}
              onChange={(event) => setSingleSubject(event.target.value)}
              placeholder="Contoh: Matematika"
              maxLength={60}
              required
              disabled={busy}
            />
          </label>
        ) : (
          <div className="stack">
            {groupSubjects.map((subject, index) => (
              <div className="group-row" key={index}>
                <label className="field">
                  <span>Bagian {index + 1} — mapel</span>
                  <input
                    value={subject}
                    onChange={(event) => updateGroup(index, event.target.value)}
                    placeholder="Contoh: Matematika"
                    maxLength={60}
                    disabled={busy}
                  />
                </label>
                <button
                  type="button"
                  className="button button-quiet button-small"
                  onClick={() =>
                    setGroupSubjects((current) =>
                      current.filter((_, itemIndex) => itemIndex !== index),
                    )
                  }
                  disabled={busy || groupSubjects.length <= 1}
                >
                  Hapus
                </button>
              </div>
            ))}
            <button
              type="button"
              className="button button-small"
              onClick={() => setGroupSubjects((current) => [...current, ""])}
              disabled={busy || groupSubjects.length >= 8}
            >
              + Tambah bagian
            </button>
            <p className="field-hint">
              Setiap bagian hanya berisi satu mapel. Soal tidak tercampur antar
              bagian.
            </p>
          </div>
        )}
      </div>

      <div className="form-section">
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
            <span className="field-hint">0 atau kosong = tanpa batas.</span>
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
              <option value="unlisted">Tautan saja</option>
            </select>
          </label>
        </div>
      </div>

      <InlineError>{error}</InlineError>
      <div className="form-actions">
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Membuat…" : "Buat ujian & lanjut tambah soal"}
        </button>
      </div>
    </form>
  );
}
