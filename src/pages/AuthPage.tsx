import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { friendlyError } from "../lib/errors";
import { InlineError, Notice } from "../components/Feedback";
import { GoogleIcon } from "../components/Icons";
import { PublicHeader } from "../components/PublicHeader";

type View = "masuk" | "daftar" | "lupa";

export function AuthPage() {
  const {
    status,
    configError,
    signInEmail,
    signInWithUsername,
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
  const [identifier, setIdentifier] = useState("");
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

    const raw = identifier.trim();
    const value = raw.startsWith("@") ? raw.slice(1) : raw;
    const isEmail = !raw.startsWith("@") && raw.includes("@");
    if (!value) {
      setError(view === "masuk" ? "Isi email atau username." : "Isi email.");
      return;
    }
    if (view !== "masuk" && !isEmail) {
      setError("Masukkan alamat email yang valid.");
      return;
    }

    if (view === "lupa") {
      setBusy(true);
      try {
        await resetPassword(value);
        setView("masuk");
        setPassword("");
        setConfirm("");
        setMessage("Tautan reset dikirim. Periksa email.");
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
      if (view === "daftar") await signUpEmail(value, password);
      else if (isEmail) await signInEmail(value, password);
      else await signInWithUsername(value, password);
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
      <main className="auth-page auth-page-simple">
        <section className="auth-card">
          {configError ? (
            <Notice kind="error" title="Konfigurasi Firebase belum lengkap">
              <p>{configError}</p>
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

              {view === "lupa" ? (
                <h1 className="auth-title">Lupa kata sandi</h1>
              ) : (
                <h1 className="sr-only">
                  {view === "masuk" ? "Masuk" : "Daftar"}
                </h1>
              )}

              <form onSubmit={handleSubmit} className="stack">
                <label className="field">
                  <span>{view === "masuk" ? "Email atau username" : "Email"}</span>
                  <input
                    type={view === "masuk" ? "text" : "email"}
                    autoComplete={view === "masuk" ? "username" : "email"}
                    inputMode={view === "masuk" ? "text" : "email"}
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    placeholder={
                      view === "masuk" ? "nama@email.com atau abc123" : "nama@email.com"
                    }
                    disabled={busy}
                    autoCapitalize="none"
                    spellCheck={false}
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
                {message ? <p className="form-success">{message}</p> : null}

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
                    className="button button-block button-google"
                    onClick={handleGoogle}
                    disabled={busy}
                  >
                    <GoogleIcon size={17} />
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
                    Kembali ke masuk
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
    </div>
  );
}
