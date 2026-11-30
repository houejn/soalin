import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { friendlyError } from "../lib/errors";
import { InlineError, Notice } from "../components/Feedback";

type Mode = "masuk" | "daftar";

export function AuthPage() {
  const {
    status,
    configError,
    signInEmail,
    signUpEmail,
    signInGoogle,
    resetPassword,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from
      ?.pathname || "/";
  const [mode, setMode] = useState<Mode>("masuk");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (status === "ready") navigate(from, { replace: true });
    if (status === "needsProfile") {
      navigate("/lengkapi-profil", { replace: true });
    }
  }, [status, from, navigate]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!email.trim() || !email.includes("@")) {
      setError("Masukkan alamat email yang valid.");
      return;
    }
    if (password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "masuk") await signInEmail(email, password);
      else await signUpEmail(email, password);
    } catch (submitError) {
      setError(friendlyError(submitError));
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await signInGoogle();
    } catch (googleError) {
      setError(friendlyError(googleError));
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    setError("");
    setMessage("");
    if (!email.trim()) {
      setError("Isi email terlebih dahulu untuk mengirim tautan reset.");
      return;
    }
    try {
      await resetPassword(email);
      setMessage("Tautan reset kata sandi sudah dikirim. Periksa kotak masuk.");
    } catch (resetError) {
      setError(friendlyError(resetError));
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-intro">
        <div className="brand brand-large">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span className="brand-text">
            <strong>Soalin</strong>
            <small>bank ujian &amp; penilaian AI</small>
          </span>
        </div>
        <h1>Ujian yang bisa dibuat, dikerjakan, dan dinilai di satu tempat.</h1>
        <p>
          Examiner membuat ujian dengan beberapa mapel dan berbagai bentuk soal.
          Murid mengerjakan lewat tautan profil examiner, lalu melihat skor dan
          umpan balik per soal.
        </p>
        <ul className="plain-list">
          <li>Pilihan ganda, PGK, menjodohkan, benar/salah, isian, dan uraian.</li>
          <li>Impor soal lewat JSON yang tervalidasi.</li>
          <li>Penilaian objektif dari kunci, uraian dan isian lewat DeepSeek.</li>
          <li>Profil examiner dan murid dengan ID yang bisa dibagikan.</li>
        </ul>
        <p className="muted small">
          Data disimpan di Firebase. Kunci API DeepSeek hanya ada di server.
        </p>
      </div>

      <div className="auth-card">
        {configError ? (
          <Notice kind="error" title="Konfigurasi Firebase belum lengkap">
            <p>{configError}</p>
            <p>
              Buka <code>INSTRUCTIONS.md</code> pada proyek, isi{" "}
              <code>.env.local</code>, lalu jalankan ulang <code>npm run dev</code>.
            </p>
          </Notice>
        ) : (
          <>
            <div className="auth-tabs" role="tablist" aria-label="Mode masuk">
              <button
                type="button"
                className={mode === "masuk" ? "active" : ""}
                onClick={() => {
                  setMode("masuk");
                  setError("");
                  setMessage("");
                }}
                role="tab"
                aria-selected={mode === "masuk"}
              >
                Masuk
              </button>
              <button
                type="button"
                className={mode === "daftar" ? "active" : ""}
                onClick={() => {
                  setMode("daftar");
                  setError("");
                  setMessage("");
                }}
                role="tab"
                aria-selected={mode === "daftar"}
              >
                Daftar
              </button>
            </div>

            <h2>{mode === "masuk" ? "Masuk ke akun" : "Buat akun baru"}</h2>
            <p className="muted small">
              {mode === "masuk"
                ? "Gunakan akun yang sudah terdaftar."
                : "Setelah mendaftar, kamu akan memilih peran dan ID profil."}
            </p>

            <form onSubmit={handleSubmit} className="stack">
              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nama@email.com"
                  disabled={busy}
                  required
                />
              </label>
              <label className="field">
                <span>Kata sandi</span>
                <input
                  type="password"
                  autoComplete={mode === "masuk" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Minimal 6 karakter"
                  disabled={busy}
                  required
                  minLength={6}
                />
              </label>
              <InlineError>{error}</InlineError>
              {message ? <Notice kind="success">{message}</Notice> : null}
              <button
                type="submit"
                className="button button-primary button-block"
                disabled={busy}
              >
                {busy
                  ? "Memproses…"
                  : mode === "masuk"
                    ? "Masuk"
                    : "Daftar"}
              </button>
            </form>

            <div className="auth-divider">
              <span>atau</span>
            </div>

            <button
              type="button"
              className="button button-block"
              onClick={handleGoogle}
              disabled={busy}
            >
              Masuk dengan Google
            </button>

            <p className="auth-help">
              {mode === "masuk" ? (
                <button type="button" className="link-button" onClick={handleReset}>
                  Lupa kata sandi?
                </button>
              ) : (
                <span>
                  Sudah punya akun?{" "}
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => setMode("masuk")}
                  >
                    Masuk
                  </button>
                </span>
              )}
            </p>
          </>
        )}
        <p className="auth-footer">
          <Link to="/">Kembali ke beranda</Link>
        </p>
      </div>
    </div>
  );
}
