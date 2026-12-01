import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getProfileByHandle,
  normalizeLookupHandle,
  sendMessage,
  validateLookupHandle,
} from "../lib/db";
import { friendlyError } from "../lib/errors";
import type { UserProfile } from "../types";
import { InlineError, Loading, Notice } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";

export function ComposeMessagePage() {
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [handle, setHandle] = useState(params.get("to") || "");
  const [recipient, setRecipient] = useState<UserProfile | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(Boolean(params.get("to")));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const initial = params.get("to");
    if (!initial) return;
    let active = true;
    setLoading(true);
    getProfileByHandle(initial)
      .then((found) => {
        if (!active) return;
        setRecipient(found);
        if (found) setHandle(found.handle);
        else setError("Profil penerima tidak ditemukan.");
      })
      .catch((lookupError) => {
        if (active) setError(friendlyError(lookupError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params]);

  async function findRecipient() {
    setError("");
    if (validateLookupHandle(handle)) {
      setError("ID penerima tidak valid.");
      return;
    }
    setLoading(true);
    try {
      const found = await getProfileByHandle(normalizeLookupHandle(handle));
      if (!found) {
        setRecipient(null);
        setError("Profil penerima tidak ditemukan.");
      } else if (found.uid === profile?.uid) {
        setRecipient(null);
        setError("Tidak bisa mengirim pesan ke diri sendiri.");
      } else {
        setRecipient(found);
      }
    } catch (lookupError) {
      setError(friendlyError(lookupError));
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    setError("");
    if (!recipient) {
      setError("Temukan penerima terlebih dahulu.");
      return;
    }
    setBusy(true);
    try {
      await sendMessage(profile, recipient, { subject, body });
      window.dispatchEvent(new Event("soalin:messages-changed"));
      navigate("/pesan", { replace: true });
    } catch (sendError) {
      setError(friendlyError(sendError));
    } finally {
      setBusy(false);
    }
  }

  if (!profile) return <Loading />;

  return (
    <div>
      <PageHeading
        title="Tulis pesan"
        subtitle="Pesan pribadi, bukan chat. Penerima akan melihatnya di kotak masuk."
        actions={
          <Link className="button" to="/pesan">
            Kembali
          </Link>
        }
      />

      <form className="form-page stack message-compose" onSubmit={handleSubmit}>
        <div className="form-section">
          <label className="field">
            <span>ID penerima</span>
            <div className="input-with-button">
              <div className="input-prefix">
                <span>@</span>
                <input
                  value={handle}
                  onChange={(event) => {
                    setHandle(
                      event.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9_-]/g, "")
                        .slice(0, 24),
                    );
                    setRecipient(null);
                    setError("");
                  }}
                  placeholder="abc123"
                  maxLength={24}
                  disabled={busy || loading}
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </div>
              <button
                type="button"
                className="button button-small"
                onClick={() => void findRecipient()}
                disabled={loading || busy}
              >
                {loading ? "Mencari…" : "Cari"}
              </button>
            </div>
            {recipient ? (
              <span className="field-hint">
                Penerima: <strong>{recipient.displayName}</strong> (@
                {recipient.handle})
              </span>
            ) : null}
          </label>

          <label className="field">
            <span>Subjek</span>
            <input
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              maxLength={120}
              required
              disabled={busy}
              placeholder="Contoh: Pertanyaan tentang ujian"
            />
          </label>

          <label className="field">
            <span>Isi pesan</span>
            <textarea
              rows={9}
              dir="auto"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={5000}
              required
              disabled={busy}
              placeholder="Tulis pesan…"
            />
            <span className="field-hint">{body.length}/5000 karakter</span>
          </label>

          <InlineError>{error}</InlineError>
          {!recipient && handle && !loading && validateLookupHandle(handle) === "" ? (
            <Notice kind="info">Klik Cari untuk memastikan penerima.</Notice>
          ) : null}

          <div className="form-actions">
            <button
              type="submit"
              className="button button-primary"
              disabled={busy || !recipient || !subject.trim() || !body.trim()}
            >
              {busy ? "Mengirim…" : "Kirim pesan"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
