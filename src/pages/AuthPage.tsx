import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { friendlyError } from "../lib/errors";
import { InlineError, Notice } from "../components/Feedback";
import { PublicFooter, PublicHeader } from "../components/PublicHeader";

type View = "masuk" | "daftar" | "lupa";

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
  const [params] = useSearchParams();
  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from
      ?.pathname || "/";
  const [view, setView] = useState<View>(
    params.get("mode") === "daftar" ? "daftar" : "masuk",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (status === "ready") navigate(from, { replace: true });
    if (status === "needsProfile") {
      navigate("/lengkapi-profil", { replace: true });
    }
  }, [status, from, navigate]);

  function switchView(next: View) {
    setView(next);
    setError("");
    setMessage("");
    setPassword("");
    setConfirm("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim() || !email.includes("@")) {
      setError("Masukkan alamat email yang valid.");
      return;
    }

    if (view === "lupa") {
      setBusy(true);
      try {
        await resetPassword(email);
        setMessage(
          "Tautan atur ulang kata sandi sudah dikirim. Periksa kotak masuk dan folder spam.",
        );
      } catch (resetError) {
        setError(friendlyError(resetError));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }
    if (view === "daftar" && password !== confirm) {
      setError("Konfirmasi kata sandi belum sama.");
      return;
    }

    setBusy(true);
    try {
      if (view === "masuk") await signInEmail(email, password);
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

  return (
    <div className="public-page">
      <PublicHeader />
      <main className="auth-page">
        <section className="auth-info">
          <p className="eyebrow">Akun Soalin</p>
          <h1>
            {view === "masuk"
              ? "Lanjutkan belajar."
              : view === "daftar"
                ? "Buat ruang belajar."
                : "Atur ulang kata sandi."}
          </h1>
          <p className="landing-lede">
            {view === "lupa"
              ? "Masukkan email akunmu. Kami akan mengirim tautan untuk membuat kata sandi baru."
              : "Satu akun untuk membuat ujian, mengerjakan asesmen, dan membagikan rangkuman."}
          </p>
          <div className="auth-points">
            <div>
              <strong>Buat ujian</strong>
              <span>Atur mapel, soal, dan waktu pengerjaan.</span>
            </div>
            <div>
              <strong>Kerjakan &amp; tinjau</strong>
              <span>Lihat skor, kunci, dan umpan balik per soal.</span>
            </div>
            <div>
              <strong>Tulis &amp; bagikan</strong>
              <span>Rangkuman dengan gambar, tabel, LaTeX, video, dan PDF.</span>
            </div>
          </div>
        </section>

        <section className="auth-card">
          {configError ? (
            <Notice kind="error" title="Konfigurasi Firebase belum lengkap">
              <p>{configError}</p>
              <p>
                Buka <code>INSTRUCTIONS.md</code>, isi <code>.env.local</code>,
                lalu jalankan ulang server.
              </p>
            </Notice>
          ) : (
            <>
              {view !== "lupa" ? (
                <div className="segmented-control" role="tablist">
                  <button
                    type="button"
                    className={view === "masuk" ? "active" : ""}
                    onClick={() => switchView("masuk")}
                    role="tab"
                    aria-selected={view === "masuk"}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    className={view === "daftar" ? "active" : ""}
                    onClick={() => switchView("daftar")}
                    role="tab"
                    aria-selected={view === "daftar"}
                  >
                    Daftar
                  </button>
                </div>
              ) : null}

              <h2>
                {view === "masuk"
                  ? "Selamat datang kembali"
                  : view === "daftar"
                    ? "Daftar akun"
                    : "Lupa kata sandi"}
              </h2>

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

                {view !== "lupa" ? (
                  <label className="field">
                    <span>Kata sandi</span>
                    <div className="password-field">
                      <input
                        type={showPassword ? "text" : "password"}
                        autoComplete={
                          view === "masuk" ? "current-password" : "new-password"
                        }
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="Minimal 8 karakter"
                        disabled={busy}
                        required
                        minLength={8}
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={
                          showPassword
                            ? "Sembunyikan kata sandi"
                            : "Tampilkan kata sandi"
                        }
                      >
                        {showPassword ? "Sembunyikan" : "Lihat"}
                      </button>
                    </div>
                    <span className="field-hint">
                      {view === "daftar"
                        ? "Gunakan minimal 8 karakter."
                        : "Kata sandi peka huruf besar/kecil."}
                    </span>
                  </label>
                ) : null}

                {view === "daftar" ? (
                  <label className="field">
                    <span>Ulangi kata sandi</span>
                    <div className="password-field">
                      <input
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirm}
                        onChange={(event) => setConfirm(event.target.value)}
                        placeholder="Ulangi kata sandi"
                        disabled={busy}
                        required
                        minLength={8}
                      />
                    </div>
                  </label>
                ) : null}

                {view === "masuk" ? (
                  <div className="form-inline-right">
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => switchView("lupa")}
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                ) : null}

                <InlineError>{error}</InlineError>
                {message ? <Notice kind="success">{message}</Notice> : null}

                <button
                  type="submit"
                  className="button button-primary button-block"
                  disabled={busy}
                >
                  {busy
                    ? "Memproses…"
                    : view === "masuk"
                      ? "Masuk"
                      : view === "daftar"
                        ? "Buat akun"
                        : "Kirim tautan reset"}
                </button>
              </form>

              {view !== "lupa" ? (
                <>
                  <div className="divider"><span>atau</span></div>
                  <button
                    type="button"
                    className="button button-block"
                    onClick={handleGoogle}
                    disabled={busy}
                  >
                    Lanjutkan dengan Google
                  </button>
                </>
              ) : (
                <p className="auth-help">
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => switchView("masuk")}
                  >
                    Kembali ke halaman masuk
                  </button>
                </p>
              )}

              <p className="auth-help">
                {view === "daftar" ? (
                  <>
                    Sudah punya akun?{" "}
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => switchView("masuk")}
                    >
                      Masuk
                    </button>
                  </>
                ) : view === "masuk" ? (
                  <>
                    Belum punya akun?{" "}
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => switchView("daftar")}
                    >
                      Daftar
                    </button>
                  </>
                ) : null}
              </p>
            </>
          )}
          <p className="auth-footer">
            <Link to="/">Kembali ke beranda</Link>
          </p>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
