import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { createGroup, listGroups } from "../lib/db";
import { friendlyError, logError } from "../lib/errors";
import type { Group } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";

export function GroupsPage() {
  const { profile } = useAuth();
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setGroups(await listGroups());
    } catch (loadError) {
      logError("groups", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    setBusy(true);
    setNotice("");
    try {
      await createGroup(profile, { name, description });
      setName("");
      setDescription("");
      setNotice("Grup dibuat.");
      await load();
    } catch (createError) {
      setNotice(friendlyError(createError));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading label="Memuat grup…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!profile) return null;

  return (
    <div className="groups-page">
      <PageHeading
        title="Grup"
        subtitle="Buat grup, tulis postingan, dan diskusikan bersama."
      />

      <form className="form-page group-create" onSubmit={handleCreate}>
        <label className="field">
          <span>Nama grup</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            required
            disabled={busy}
            placeholder="Contoh: Belajar Matematika"
          />
        </label>
        <label className="field">
          <span>Deskripsi (opsional)</span>
          <textarea
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={300}
            disabled={busy}
            placeholder="Tujuan grup."
          />
        </label>
        {notice ? <p className="form-success">{notice}</p> : null}
        <div className="form-actions">
          <button className="button button-primary" type="submit" disabled={busy}>
            {busy ? "Membuat…" : "Buat grup"}
          </button>
        </div>
      </form>

      {groups.length === 0 ? (
        <EmptyState title="Belum ada grup" />
      ) : (
        <div className="group-grid">
          {groups.map((group) => (
            <Link className="group-card" to={`/grup/${group.id}`} key={group.id}>
              <strong>{group.name}</strong>
              <span className="muted small">
                {group.description || "Tanpa deskripsi."}
              </span>
              <span className="muted small">
                Dibuat oleh {group.ownerName}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
