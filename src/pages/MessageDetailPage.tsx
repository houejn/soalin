import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Timestamp } from "firebase/firestore";
import { useAuth } from "../context/AuthContext";
import { getMessage, markMessageRead } from "../lib/db";
import { formatDateTime } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Message } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { ClockIcon, ReplyIcon } from "../components/Icons";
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
  const person = incoming
    ? { name: message.senderName, handle: message.senderHandle }
    : { name: message.recipientName, handle: message.recipientHandle };
  const replySubject = /^re:\s*/i.test(message.subject)
    ? message.subject
    : `Re: ${message.subject}`;
  const replyParams = new URLSearchParams({
    to: person.handle,
    subject: replySubject,
    replyTo: message.id,
  });

  return (
    <article className="message-detail-page">
      <header className="message-detail-head">
        <div className="message-meta-stack">
          <div className="message-meta-line">
            <span className="message-badge" aria-hidden="true">
              <ClockIcon size={12} />
            </span>
            <span>{formatDateTime(message.createdAt)}</span>
          </div>
          <div className="message-meta-line">
            <span className="message-badge" aria-hidden="true">
              {incoming ? "frm" : "to"}
            </span>
            <Link className="message-person" to={`/u/${person.handle}`}>
              {person.name} @{person.handle}
            </Link>
          </div>
          <div className="message-meta-line">
            <span className="message-badge" aria-hidden="true">
              sub
            </span>
            <strong>{message.subject}</strong>
          </div>
        </div>
        {incoming ? (
          <Link
            className="icon-button"
            to={`/pesan/baru?${replyParams.toString()}`}
            aria-label="Balas pesan"
            title="Balas"
          >
            <ReplyIcon size={18} />
          </Link>
        ) : null}
      </header>

      <div className="message-body">
        <RichText text={message.body} />
      </div>
    </article>
  );
}
