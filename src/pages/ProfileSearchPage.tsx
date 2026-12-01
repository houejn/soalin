import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getProfileByHandle, listUsers } from "../lib/db";
import { logError } from "../lib/errors";
import type { UserProfile } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { UserAvatar } from "../components/UserAvatar";

export function ProfileSearchPage() {
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const q = params.get("q") || "";
  const [input, setInput] = useState(q);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [directProfile, setDirectProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setInput(q);
  }, [q]);

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      setUsers(await listUsers(120));
    } catch (loadError) {
      logError("profile-search", loadError);
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Pencarian belum dapat dimuat.",
      );
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    void load();
  }, [load]);

  const needle = q.trim().toLowerCase().replace(/^@/, "");

  useEffect(() => {
    if (!needle || !/^[a-z0-9][a-z0-9_-]{2,23}$/.test(needle)) {
      setDirectProfile(null);
      return;
    }
    let active = true;
    getProfileByHandle(needle)
      .then((found) => {
        if (active) setDirectProfile(found);
      })
      .catch(() => {
        if (active) setDirectProfile(null);
      });
    return () => {
      active = false;
    };
  }, [needle]);

  const results = useMemo(() => {
    const base = !needle
      ? users.slice(0, 10)
      : users.filter((user) =>
          [user.displayName, user.handle, user.bio]
            .join(" ")
            .toLowerCase()
            .includes(needle),
        );
    if (directProfile && !base.some((user) => user.uid === directProfile.uid)) {
      return [directProfile, ...base];
    }
    return base;
  }, [users, needle, directProfile]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = input.trim();
    navigate(
      value
        ? `/cari-profil?q=${encodeURIComponent(value)}`
        : "/cari-profil",
    );
  }

  if (loading) return <Loading label="Memuat profil…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="search-page">
      <h1 className="page-title">Cari profil</h1>
      <form className="inline-search" onSubmit={handleSubmit} role="search">
        <input
          type="search"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Nama atau username…"
          aria-label="Cari profil"
        />
        <button type="submit" className="button button-primary">
          Cari
        </button>
      </form>

      {results.length === 0 ? (
        <EmptyState title="Profil tidak ditemukan" />
      ) : (
        <ul className="people-list flat">
          {results.map((user) => (
            <li key={user.uid}>
              <Link to={`/u/${user.handle}`}>
                <UserAvatar
                  name={user.displayName}
                  photoURL={user.photoURL}
                  size="md"
                />
                <span>
                  <strong>{user.displayName}</strong>
                  <small>@{user.handle}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
