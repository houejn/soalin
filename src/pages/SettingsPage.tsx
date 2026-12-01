import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { updateProfile } from "../lib/db";
import { friendlyError } from "../lib/errors";
import { AvatarPicker } from "../components/AvatarPicker";
import { InlineError, Notice } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";

export function SettingsPage() {
  const {
    profile,
    user,
    refreshProfile,
    resetPassword,
    signOutUser,
  } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(profile?.displayName || "");
  const [bio, setBio] = useState(profile?.bio || "");
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  if (!profile) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      await updateProfile(profile!.uid, {
        displayName,
        bio,
        photoURL,
      });
      await refreshProfile();
      setSuccess("Profil diperbarui.");
    } catch (saveError) {
      setError(friendlyError(saveError));
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword() {
    if (!user?.email) return;
    setResetMessage("");
    try {
      await resetPassword(user.email);
      setResetMessage("Tautan atur ulang kata sandi dikirim ke emailmu.");
    } catch (resetError) {
      setResetMessage(friendlyError(resetError));
    }
  }

  async function handleSignOut() {
    await signOutUser();
    navigate("/", { replace: true });
  }

  return (
    <div>
      <PageHeading
        title="Pengaturan"
        subtitle="Profil, foto, dan keamanan akun."
        actions={
          <Link className="button" to={`/u/${profile.handle}`}>
            Lihat profil
          </Link>
        }
      />

      <div className="settings-layout">
        <form className="form-page stack" onSubmit={handleSubmit}>
          <div className="form-section">
            <h2>Profil</h2>
            <AvatarPicker
              name={displayName || profile.displayName}
              value={photoURL}
              onChange={setPhotoURL}
            />
            <label className="field">
              <span>Nama tampilan</span>
              <input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={60}
                required
                disabled={busy}
              />
            </label>
            <label className="field">
              <span>ID profil</span>
              <input value={`@${profile.handle}`} readOnly />
              <span className="field-hint">
                ID tiga huruf dan tiga angka. Tidak dapat diubah.
              </span>
            </label>
            <label className="field">
              <span>Bio</span>
              <textarea
                rows={3}
                dir="auto"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                maxLength={280}
                disabled={busy}
              />
              <span className="field-hint">{bio.length}/280 karakter</span>
            </label>
            <InlineError>{error}</InlineError>
            {success ? <Notice kind="success">{success}</Notice> : null}
            <div className="form-actions">
              <button className="button button-primary" type="submit" disabled={busy}>
                {busy ? "Menyimpan…" : "Simpan profil"}
              </button>
            </div>
          </div>
        </form>

        <aside className="settings-side">
          <div className="side-section">
            <h2>Akun</h2>
            <dl className="definition-list compact">
              <dt>Email</dt>
              <dd>{user?.email || "—"}</dd>
              <dt>Status email</dt>
              <dd>{user?.emailVerified ? "Terverifikasi" : "Belum terverifikasi"}</dd>
            </dl>
            <button
              type="button"
              className="button button-small button-block"
              onClick={handleResetPassword}
            >
              Kirim tautan atur ulang kata sandi
            </button>
            {resetMessage ? (
              <p className="small muted">{resetMessage}</p>
            ) : null}
          </div>

          {profile.isAdmin ? (
            <div className="side-section">
              <h2>Admin</h2>
              <p className="small muted">
                Kelola artikel dan pengumuman platform.
              </p>
              <Link className="button button-small button-block" to="/admin">
                Buka CMS
              </Link>
            </div>
          ) : null}

          <div className="side-section">
            <h2>Sesi</h2>
            <button
              type="button"
              className="button button-block"
              onClick={handleSignOut}
            >
              Keluar dari akun
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
