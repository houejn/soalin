import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { friendlyError } from "../lib/errors";
import { InlineError, Notice } from "./Feedback";

export function EmailVerificationNotice({ compact = false }: { compact?: boolean }) {
  const { user, sendVerificationEmail, reloadUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  if (!user || user.emailVerified) return null;

  async function resend() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await sendVerificationEmail();
      setMessage("Tautan verifikasi dikirim. Periksa kotak masuk dan folder spam.");
    } catch (sendError) {
      setError(friendlyError(sendError));
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await reloadUser();
      if (!user?.emailVerified) {
        setMessage("Email belum terverifikasi. Buka tautan di email lalu coba lagi.");
      }
    } catch (checkError) {
      setError(friendlyError(checkError));
    } finally {
      setBusy(false);
    }
  }

  if (compact) {
    return (
      <div className="email-strip">
        <span>
          Email <strong>{user.email}</strong> belum diverifikasi.
        </span>
        <button type="button" className="link-button" onClick={resend} disabled={busy}>
          Kirim ulang
        </button>
        <button type="button" className="link-button" onClick={check} disabled={busy}>
          Sudah verifikasi
        </button>
        {message ? <span className="muted small">{message}</span> : null}
        {error ? <span className="form-error">{error}</span> : null}
      </div>
    );
  }

  return (
    <div className="verification-notice">
      <Notice kind="info" title="Verifikasi email">
        <p>
          Kami mengirim tautan verifikasi ke <strong>{user.email}</strong>.
          Verifikasi membantu menjaga akun dan notifikasi.
        </p>
        <div className="form-actions">
          <button
            type="button"
            className="button button-small"
            onClick={resend}
            disabled={busy}
          >
            Kirim ulang
          </button>
          <button
            type="button"
            className="button button-small"
            onClick={check}
            disabled={busy}
          >
            Sudah verifikasi
          </button>
        </div>
        {message ? <p className="small muted">{message}</p> : null}
        <InlineError>{error}</InlineError>
      </Notice>
    </div>
  );
}
