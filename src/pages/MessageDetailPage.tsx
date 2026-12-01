import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Timestamp } from "firebase/firestore";
import { useAuth } from "../context/AuthContext";
import { getMessage, markMessageRead } from "../lib/db";
import { formatDateTime } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Message } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";
import { RichText } from "../components/RichText";

export function MessageDetailPage() {
  const { messageId = "" } = useParams();
  const { profile } = useAuth();
  const [message, setMessage] = useState<Message | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const loaded = await getMessage(messageId);
      setMessage(loaded);
      if (
        loaded &&
        profile &&
        loaded.recipientUid === profile.uid &&
        !loaded.readAt
      ) {
        await markMessageRead(loaded.id);
        window.dispatchEvent(new Event("soalin:messages-changed"));
        setMessage({ ...loaded, readAt: Timestamp.now() });
      }
    } catch (loadError) {
      logError("message-detail", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [messageId, profile]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Loading label="Membuka pesan…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!message) return <EmptyState title="Pesan tidak ditemukan" />;

  const incoming = profile?.uid === message.recipientUid;
  const other = incoming
    ? { name: message.senderName, handle: message.senderHandle }
    : { name: message.recipientName, handle: message.recipientHandle };

  return (
    <div className="message-detail-page">
      <PageHeading
        title={message.subject}
        subtitle={`${incoming ? "Dari" : "Kepada"} ${other.name} · ${formatDateTime(
          message.createdAt,
        )}`}
        actions={
          <Link className="button" to="/pesan">
            Kembali
          </Link>
        }
      />

      <article className="message-sheet">
        <dl className="message-meta">
          <div>
            <dt>Dari</dt>
            <dd>
              <Link to={`/u/${message.senderHandle}`}>{message.senderName}</Link>{" "}
              <span className="muted">@{message.senderHandle}</span>
            </dd>
          </div>
          <div>
            <dt>Kepada</dt>
            <dd>
              <Link to={`/u/${message.recipientHandle}`}>
                {message.recipientName}
              </Link>{" "}
              <span className="muted">@{message.recipientHandle}</span>
            </dd>
          </div>
          <div>
            <dt>Tanggal</dt>
            <dd>{formatDateTime(message.createdAt)}</dd>
          </div>
        </dl>
        <div className="message-body">
          <RichText text={message.body} />
        </div>
        <div className="form-actions">
          <Link
            className="button button-primary"
            to={`/pesan/baru?to=${other.handle}`}
          >
            Balas
          </Link>
          <Link className="button" to={`/u/${other.handle}`}>
            Lihat profil
          </Link>
        </div>
      </article>
    </div>
  );
}
