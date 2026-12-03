import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { isGroupMember, listGroups } from "../lib/db";
import { createAvatarDataUrl } from "../lib/avatar";
import { friendlyError, logError } from "../lib/errors";
import type { Group } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";

export function GroupsPage() {
  const { profile } = useAuth();
  const [groups, setGroups] = useState<Group[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      const all = await listGroups();
      const visible: Group[] = [];
      for (const group of all) {
        if (
          group.visibility === "public" ||
          group.ownerUid === profile.uid ||
          profile.isAdmin ||
          (await isGroupMember(group.id, profile.uid))
        ) {
          visible.push(group);
        }
      }
      setGroups(visible);
    } catch (loadError) {
      logError("groups", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    void load();
  }, [load]);

  const needle = query.trim().toLowerCase();
  const filtered = groups.filter((group) =>
    needle
      ? [group.name, group.description, group.ownerName]
          .join(" ")
          .toLowerCase()
          .includes(needle)
      : true,
  );

  if (loading) return <Loading label="Memuat grup…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!profile) return null;

  return (
    <div className="groups-page">
      <PageHeading
        title="Grup"
        subtitle="Forum belajar, berbagi gambar, dan berdiskusi."
        actions={
          <Link className="button button-primary" to="/grup/baru">
            Buat grup
          </Link>
        }
      />

      <form className="inline-search group-search" role="search">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari grup…"
          aria-label="Cari grup"
        />
      </form>

      {filtered.length === 0 ? (
        <EmptyState title={needle ? "Grup tidak ditemukan" : "Belum ada grup"}>
          <Link to="/grup/baru">Buat grup pertama.</Link>
        </EmptyState>
      ) : (
        <div className="group-grid">
          {filtered.map((group) => (
            <Link className="group-card" to={`/grup/${group.id}`} key={group.id}>
              <img
                className="group-photo"
                src={group.photoURL || createAvatarDataUrl(group.name)}
                alt=""
              />
              <div className="group-card-body">
                <strong>{group.name}</strong>
                <span className="muted small">
                  {group.description || "Tanpa deskripsi."}
                </span>
                <span className="muted small">
                  {group.visibility === "private" ? "Privat" : "Publik"} ·{" "}
                  {group.memberCount} anggota · @{group.ownerHandle}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
