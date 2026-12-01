import {
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { listInbox } from "../lib/db";
import { EmailVerificationNotice } from "./EmailVerificationNotice";
import { UserAvatar } from "./UserAvatar";

export function Layout({ children }: { children?: ReactNode }) {
  const { profile, signOutUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (location.pathname === "/cari") setQuery(params.get("q") || "");
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    async function refreshUnread() {
      try {
        const inbox = await listInbox(profile!.uid, 100);
        if (active) setUnread(inbox.filter((message) => !message.readAt).length);
      } catch {
        if (active) setUnread(0);
      }
    }
    void refreshUnread();
    window.addEventListener("soalin:messages-changed", refreshUnread);
    return () => {
      active = false;
      window.removeEventListener("soalin:messages-changed", refreshUnread);
    };
  }, [profile]);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    navigate(`/cari?q=${encodeURIComponent(value)}`);
  }

  async function handleSignOut() {
    await signOutUser();
    navigate("/", { replace: true });
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Lewati ke konten
      </a>
      <header className="app-header">
        <div className="app-header-inner">
          <Link className="brand" to="/" aria-label="Soalin, beranda">
            Soalin
          </Link>

          <form className="app-search" onSubmit={handleSearch} role="search">
            <label className="sr-only" htmlFor="global-search">
              Cari ujian atau profil
            </label>
            <input
              id="global-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari ujian atau profil…"
            />
            <button type="submit" className="button button-small">
              Cari
            </button>
          </form>

          <nav className="app-nav" aria-label="Navigasi utama">
            <NavLink to="/" end>
              Beranda
            </NavLink>
            <NavLink to="/tulis">Tulis</NavLink>
            <NavLink to="/pesan" className="messages-link">
              Pesan
              {unread > 0 ? <span className="nav-badge">{unread}</span> : null}
            </NavLink>
            {profile?.isAdmin ? <NavLink to="/admin">Admin</NavLink> : null}
          </nav>

          {profile ? (
            <details className="account-menu">
              <summary aria-label="Menu akun">
                <UserAvatar
                  name={profile.displayName}
                  photoURL={profile.photoURL}
                  size="sm"
                />
              </summary>
              <div className="account-popover">
                <div className="account-summary">
                  <strong>{profile.displayName}</strong>
                  <span className="muted small">@{profile.handle}</span>
                </div>
                <Link to={`/u/${profile.handle}`}>Profil</Link>
                <Link to="/pengaturan">Pengaturan</Link>
                <button type="button" onClick={handleSignOut}>
                  Keluar
                </button>
              </div>
            </details>
          ) : null}
        </div>
      </header>

      <div className="app-subheader">
        <EmailVerificationNotice compact />
      </div>

      <main id="main" className="container page">
        {children ?? <Outlet />}
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>Soalin</span>
          <span className="footer-links">
            <a href="/#tentang">Tentang</a>
            <a href="/#panduan">Panduan</a>
            <Link to="/artikel">Artikel</Link>
            <Link to="/pengaturan">Pengaturan</Link>
          </span>
        </div>
      </footer>
    </>
  );
}
