import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { listInbox, listSent } from "../lib/db";
import { formatDateTime } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Message } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";

type Tab = "masuk" | "terkirim";

export function MessagesPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<Tab>("masuk");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      setMessages(
        tab === "masuk"
          ? await listInbox(profile.uid)
          : await listSent(profile.uid),
      );
    } catch (loadError) {
      logError("messages", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [profile, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!profile) return null;
  if (loading) return <Loading label="Memuat pesan…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const unread = messages.filter((message) => !message.readAt).length;

  return (
    <div className="messages-page">
      <div className="message-page-head">
        <h1 className="page-title">Pesan</h1>
        <Link className="small" to="/pesan/baru">
          Tulis pesan
        </Link>
      </div>

      <div className="segmented-control message-tabs">
        <button
          type="button"
          className={tab === "masuk" ? "active" : ""}
          onClick={() => setTab("masuk")}
        >
          Masuk {tab === "masuk" && unread > 0 ? `(${unread})` : ""}
        </button>
        <button
          type="button"
          className={tab === "terkirim" ? "active" : ""}
          onClick={() => setTab("terkirim")}
        >
          Terkirim
        </button>
      </div>

      {messages.length === 0 ? (
        <EmptyState title={tab === "masuk" ? "Belum ada pesan" : "Belum ada pesan terkirim"} />
      ) : (
        <div className="message-list">
          {messages.map((message) => {
            const person =
              tab === "masuk"
                ? {
                    name: message.senderName,
                    handle: message.senderHandle,
                  }
                : {
                    name: message.recipientName,
                    handle: message.recipientHandle,
                  };
            return (
              <Link
                className={`message-row${!message.readAt && tab === "masuk" ? " unread" : ""}`}
                to={`/pesan/${message.id}`}
                key={message.id}
              >
                <span className="message-dot" aria-hidden="true" />
                <div className="message-main">
                  <div className="message-top">
                    <strong>
                      {person.name} <span>@{person.handle}</span>
                    </strong>
                    <span className="message-date">
                      {formatDateTime(message.createdAt)}
                    </span>
                  </div>
                  <span className="message-subject">{message.subject}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
