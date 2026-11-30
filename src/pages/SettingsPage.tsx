import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { updateProfile } from "../lib/db";
import { friendlyError } from "../lib/errors";
import type { Role } from "../types";
import { InlineError, Notice } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";

export function SettingsPage() {
  const { profile, user, refreshProfile, signOutUser } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(profile?.displayName || "");
  const [bio, setBio] = useState(profile?.bio || "");
  const [role, setRole] = useState<Role>(profile?.role || "student");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!profile) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      await updateProfile(profile!.uid, { displayName, bio, role });
      await refreshProfile();
      setSuccess("Profil berhasil diperbarui.");
    } catch (saveError) {
      setError(friendlyError(saveError));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    await signOutUser();
    navigate("/masuk", { replace: true });
  }

  return (
    <div>
      <PageHeading
        title="Pengaturan"
        subtitle="Ubah nama, bio, dan peran. ID profil bersifat tetap."
        actions={
          <Link className="button" to={`/u/${profile.handle}`}>
            Lihat profil
          </Link>
        }
      />

      <div className="settings-layout">
        <form className="panel" onSubmit={handleSubmit}>
          <div className="panel-heading">
            <h2>Profil</h2>
          </div>
          <div className="panel-body stack">
            <div className="form-grid">
              <label className="field">
                <span>Nama tampilan</span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  maxLength={60}
                  required
                  disabled={busy}
                />
              </label>
              <label className="field">
                <span>ID profil</span>
                <input type="text" value={`@${profile.handle}`} readOnly />
                <span className="field-hint">
                  ID tidak bisa diubah agar tautan yang dibagikan tetap valid.
                </span>
              </label>
            </div>

            <label className="field">
              <span>Bio</span>
              <textarea
                rows={3}
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                maxLength={280}
                disabled={busy}
              />
              <span className="field-hint">{bio.length}/280 karakter</span>
            </label>

            <fieldset className="role-choice">
              <legend>Peran</legend>
              <label className={role === "examiner" ? "role-option active" : "role-option"}>
                <input
                  type="radio"
                  name="role"
                  checked={role === "examiner"}
                  onChange={() => setRole("examiner")}
                  disabled={busy}
                />
                <span>
                  <strong>Examiner / guru</strong>
                  <small>Membuat ujian dan melihat hasil murid.</small>
                </span>
              </label>
              <label className={role === "student" ? "role-option active" : "role-option"}>
                <input
                  type="radio"
                  name="role"
                  checked={role === "student"}
                  onChange={() => setRole("student")}
                  disabled={busy}
                />
                <span>
                  <strong>Murid</strong>
                  <small>Mengerjakan ujian dan melihat hasil.</small>
                </span>
              </label>
            </fieldset>
            {profile.role === "examiner" && role === "student" ? (
              <Notice kind="warning">
                Dengan menjadi murid, beranda tidak lagi menampilkan panel
                pembuatan ujian. Ujian yang sudah ada tetap tersimpan dan bisa
                diakses lewat profil. Kamu dapat mengganti peran kembali kapan
                saja.
              </Notice>
            ) : null}

            <InlineError>{error}</InlineError>
            {success ? <Notice kind="success">{success}</Notice> : null}
            <div className="form-actions">
              <button
                type="submit"
                className="button button-primary"
                disabled={busy}
              >
                {busy ? "Menyimpan…" : "Simpan perubahan"}
              </button>
            </div>
          </div>
        </form>

        <aside className="settings-side">
          <div className="side-card">
            <h2>Akun</h2>
            <dl className="definition-list compact">
              <dt>Email</dt>
              <dd>{user?.email || "—"}</dd>
              <dt>UID Firebase</dt>
              <dd className="mono small">{user?.uid || "—"}</dd>
              <dt>ID publik</dt>
              <dd>@{profile.handle}</dd>
            </dl>
            <button
              type="button"
              className="button button-block"
              onClick={handleSignOut}
            >
              Keluar dari akun
            </button>
          </div>

          <div className="side-card">
            <h2>Keamanan data</h2>
            <p className="small muted">
              Kunci API DeepSeek hanya disimpan sebagai environment variable di
              server. Jangan pernah menaruh kunci di kode klien atau repositori.
            </p>
            <p className="small muted">
              Kunci jawaban disimpan di subkoleksi terpisah dan hanya dapat
              dibaca oleh examiner. Murid menerima soal tanpa kunci.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
