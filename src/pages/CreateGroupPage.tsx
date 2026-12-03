import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { createGroup } from "../lib/db";
import { friendlyError } from "../lib/errors";
import { imageFileToDataUrl } from "../lib/image";
import { Notice } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";

export function CreateGroupPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [photoURL, setPhotoURL] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [postPolicy, setPostPolicy] = useState<"admin" | "members">("members");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    try {
      setPhotoURL(await imageFileToDataUrl(file, 500));
      setError("");
    } catch (uploadError) {
      setError(friendlyError(uploadError));
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    setBusy(true);
    setError("");
    try {
      const id = await createGroup(profile, {
        name,
        description,
        photoURL,
        visibility,
        postPolicy,
      });
      navigate(`/grup/${id}`);
    } catch (createError) {
      setError(friendlyError(createError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="create-group-page">
      <PageHeading
        title="Buat grup"
        subtitle="Buat forum kecil untuk berbagi soal, gambar, dan diskusi."
        actions={<Link className="button" to="/grup">Batal</Link>}
      />
      {error ? <Notice kind="error">{error}</Notice> : null}
      <form className="form-page stack" onSubmit={submit}>
        <div className="group-photo-picker">
          {photoURL ? (
            <img src={photoURL} alt="" className="group-photo" />
          ) : (
            <span className="group-photo group-photo-empty">PP</span>
          )}
          <label className="field">
            <span>Foto grup</span>
            <input type="file" accept="image/*" onChange={(event) => void upload(event.target.files?.[0])} />
          </label>
        </div>
        <label className="field">
          <span>Nama grup</span>
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required disabled={busy} />
        </label>
        <label className="field">
          <span>Deskripsi</span>
          <textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={300} disabled={busy} />
        </label>
        <div className="form-grid">
          <label className="field">
            <span>Visibilitas</span>
            <select value={visibility} onChange={(event) => setVisibility(event.target.value as "public" | "private")} disabled={busy}>
              <option value="public">Publik</option>
              <option value="private">Privat</option>
            </select>
          </label>
          <label className="field">
            <span>Yang boleh posting</span>
            <select value={postPolicy} onChange={(event) => setPostPolicy(event.target.value as "admin" | "members")} disabled={busy}>
              <option value="members">Semua anggota</option>
              <option value="admin">Hanya admin grup</option>
            </select>
          </label>
        </div>
        <div className="form-actions">
          <button className="button button-primary" type="submit" disabled={busy}>
            {busy ? "Membuat…" : "Buat grup"}
          </button>
        </div>
      </form>
    </div>
  );
}
