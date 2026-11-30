import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  createProfile,
  getProfileByHandle,
  HandleTakenError,
  normalizeHandle,
  validateHandle,
} from "../lib/db";
import { friendlyError } from "../lib/errors";
import type { Role } from "../types";
import { InlineError, Loading, Notice } from "../components/Feedback";

function suggestedHandle(name: string, email: string) {
  const base = (name || email.split("@")[0] || "pengguna")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);
  return base.length >= 3 ? base : `pengguna-${Math.floor(Math.random() * 900 + 100)}`;
}

export function OnboardingPage() {
  const { status, user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(
    user?.displayName || "",
  );
  const [handle, setHandle] = useState(
    suggestedHandle(user?.displayName || "", user?.email || ""),
  );
  const [role, setRole] = useState<Role>("examiner");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [checkingHandle, setCheckingHandle] = useState(false);

  useEffect(() => {
    if (status === "signedOut") navigate("/masuk", { replace: true });
    if (status === "ready" && profile) navigate("/", { replace: true });
  }, [status, profile, navigate]);

  useEffect(() => {
    if (!user) return;
    if (!displayName && user.displayName) setDisplayName(user.displayName);
    if (!handle) {
      setHandle(suggestedHandle(user.displayName || "", user.email || ""));
    }
  }, [user, displayName, handle]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const name = displayName.trim();
    if (name.length < 2) {
      setError("Nama tampilan minimal 2 karakter.");
      return;
    }
    const handleError = validateHandle(handle);
    if (handleError) {
      setError(handleError);
      return;
    }
    if (role !== "examiner" && role !== "student") {
      setError("Pilih peran terlebih dahulu.");
      return;
    }
    setBusy(true);
    setCheckingHandle(true);
    try {
      const existing = await getProfileByHandle(handle);
      if (existing) {
        setError("ID/username tersebut sudah dipakai. Pilih yang lain.");
        return;
      }
      await createProfile(
        user!.uid,
        {
          displayName: name,
          handle: normalizeHandle(handle),
          role,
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
      setCheckingHandle(false);
    }
  }

  if (status === "loading") return <Loading label="Menyiapkan akun…" />;
  if (!user) return <Loading label="Mengalihkan ke halaman masuk…" />;

  return (
    <div className="onboarding-page">
      <div className="onboarding-intro">
        <h1>Lengkapi profil</h1>
        <p>
          ID profil dipakai untuk menemukan examiner, teman, dan ujian. Pilih ID
          yang mudah dibagikan, misalnya <code>bu-rani</code> atau{" "}
          <code>rani-sd5</code>.
        </p>
        <dl className="definition-list">
          <dt>Examiner / guru</dt>
          <dd>Membuat ujian, menambahkan mapel dan soal, serta melihat hasil murid.</dd>
          <dt>Murid</dt>
          <dd>Mengerjakan ujian yang tersedia, melihat skor, dan melanjutkan ujian.</dd>
        </dl>
      </div>

      <form className="panel onboarding-form" onSubmit={handleSubmit}>
        <div className="panel-heading">
          <h2>Profil baru</h2>
        </div>
        <div className="panel-body stack">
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
            <span>ID / username</span>
            <div className="input-prefix">
              <span>@</span>
              <input
                type="text"
                value={handle}
                onChange={(event) => setHandle(normalizeHandle(event.target.value))}
                placeholder="bu-rani"
                maxLength={24}
                required
                disabled={busy}
              />
            </div>
            <span className="field-hint">
              Huruf kecil, angka, tanda hubung, atau garis bawah. Tidak bisa
              diubah setelah dibuat.
            </span>
          </label>

          <fieldset className="role-choice">
            <legend>Peran</legend>
            <label className={role === "examiner" ? "role-option active" : "role-option"}>
              <input
                type="radio"
                name="role"
                value="examiner"
                checked={role === "examiner"}
                onChange={() => setRole("examiner")}
                disabled={busy}
              />
              <span>
                <strong>Examiner / guru</strong>
                <small>Membuat ujian dan menilai.</small>
              </span>
            </label>
            <label className={role === "student" ? "role-option active" : "role-option"}>
              <input
                type="radio"
                name="role"
                value="student"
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
          {busy && checkingHandle ? (
            <Notice kind="info">Memeriksa ID dan membuat profil…</Notice>
          ) : null}

          <button
            type="submit"
            className="button button-primary button-block"
            disabled={busy}
          >
            {busy ? "Menyimpan…" : "Simpan profil"}
          </button>
        </div>
      </form>
    </div>
  );
}
