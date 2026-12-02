import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  createProfile,
  getProfileByHandle,
  HandleTakenError,
  normalizeHandle,
  suggestedHandle,
  validateHandle,
} from "../lib/db";
import { friendlyError } from "../lib/errors";
import { BrandLogo } from "../components/BrandLogo";
import { InlineError, Loading, Notice } from "../components/Feedback";
import { EmailVerificationNotice } from "../components/EmailVerificationNotice";

export function OnboardingPage() {
  const { status, user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [handle, setHandle] = useState(
    suggestedHandle(user?.displayName || "", user?.email || ""),
  );
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "signedOut") navigate("/masuk", { replace: true });
    if (status === "ready" && profile) navigate("/", { replace: true });
  }, [status, profile, navigate]);

  function handleHandleChange(value: string) {
    // Jangan trim/normalize saat mengetik; hanya batasi karakter agar kursor
    // tidak melompat dan pengguna bisa menghapus teks.
    setHandle(value.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6));
    setError("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const name = displayName.trim();
    if (name.length < 2) {
      setError("Nama tampilan minimal 2 karakter.");
      return;
    }
    if (!/^\d{3}$/.test(handle.slice(3))) {
      setError("ID harus terdiri dari 3 huruf diikuti 3 angka, contoh abc123.");
      return;
    }
    const handleError = validateHandle(handle);
    if (handleError) {
      setError(handleError);
      return;
    }

    setBusy(true);
    try {
      const existing = await getProfileByHandle(handle);
      if (existing) {
        setError("ID tersebut sudah dipakai. Coba tiga angka lain.");
        return;
      }
      await createProfile(
        user!.uid,
        {
          displayName: name,
          handle: normalizeHandle(handle),
          bio,
        },
        user?.photoURL || "",
      );
      await refreshProfile();
      navigate("/", { replace: true });
    } catch (submitError) {
      if (submitError instanceof HandleTakenError) {
        setError(submitError.message);
      } else {
        setError(friendlyError(submitError));
      }
    } finally {
      setBusy(false);
    }
  }

  if (status === "loading") return <Loading label="Menyiapkan akun…" />;
  if (!user) return <Loading label="Mengalihkan ke halaman masuk…" />;

  return (
    <div className="onboarding-page">
      <div className="onboarding-brand">
        <Link to="/" className="brand"><BrandLogo /></Link>
        <p className="eyebrow">Satu langkah lagi</p>
        <h1>Lengkapi profilmu</h1>
        <p className="landing-lede">
          ID profil dipakai untuk membagikan soal dan catatan. Semua akun
          bisa membuat soal, mengerjakan, dan menulis catatan.
        </p>
        <div className="onboarding-preview">
          <div className="profile-preview-avatar">
            {displayName ? displayName.slice(0, 2).toUpperCase() : "?"}
          </div>
          <div>
            <strong>{displayName || "Nama tampilan"}</strong>
            <span className="muted">@{handle || "abc123"}</span>
            <p className="small muted">
              Foto profil otomatis dibuat. Bisa diganti di pengaturan.
            </p>
          </div>
        </div>
      </div>

      <form className="onboarding-form" onSubmit={handleSubmit}>
        <h2>Profil baru</h2>
        <EmailVerificationNotice compact />
        <div className="stack">
          <label className="field">
            <span>Nama tampilan</span>
            <input
              type="text"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="Contoh: Rani Kusuma"
              maxLength={60}
              required
              disabled={busy}
            />
          </label>

          <label className="field">
            <span>ID profil</span>
            <div className="input-prefix">
              <span>@</span>
              <input
                type="text"
                value={handle}
                onChange={(event) => handleHandleChange(event.target.value)}
                placeholder="abc123"
                maxLength={6}
                pattern="[a-z]{3}[0-9]{3}"
                title="3 huruf lalu 3 angka, contoh abc123"
                required
                disabled={busy}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </div>
            <span className="field-hint">
              3 huruf kecil lalu 3 angka. Contoh: abc123. ID tidak bisa diubah
              setelah dibuat.
            </span>
          </label>

          <label className="field">
            <span>Bio (opsional)</span>
            <textarea
              rows={3}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              maxLength={280}
              placeholder="Sekolah, kelas, atau keterangan singkat."
              disabled={busy}
            />
            <span className="field-hint">{bio.length}/280 karakter</span>
          </label>

          <InlineError>{error}</InlineError>
          {busy ? <Notice kind="info">Membuat profil…</Notice> : null}

          <button
            type="submit"
            className="button button-primary button-block"
            disabled={busy}
          >
            {busy ? "Menyimpan…" : "Mulai menggunakan Soalin"}
          </button>
          <p className="small muted center">
            Dengan lanjut, kamu menyetujui penggunaan akun untuk menyimpan
            soal dan catatan belajarmu.
          </p>
        </div>
      </form>
    </div>
  );
}
