import { useEffect, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { listInbox } from "../lib/db";
import { BrandLogo } from "./BrandLogo";
import { EmailVerificationNotice } from "./EmailVerificationNotice";
import { CloseIcon } from "./Icons";
import { UserAvatar } from "./UserAvatar";

export function Layout({ children }: { children?: ReactNode }) {
  const { profile, signOutUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [unread, setUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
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

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  async function handleSignOut() {
    setMenuOpen(false);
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
            <BrandLogo />
          </Link>

          {profile ? (
            <button
              type="button"
              className="profile-trigger"
              onClick={() => setMenuOpen(true)}
              aria-label="Buka profil dan menu"
              aria-expanded={menuOpen}
            >
              <UserAvatar
                name={profile.displayName}
                photoURL={profile.photoURL}
                size="md"
              />
              {unread > 0 ? <span className="profile-dot" /> : null}
            </button>
          ) : null}
        </div>
      </header>

      <div className="app-subheader">
        <EmailVerificationNotice compact />
      </div>

      {profile && menuOpen ? (
        <div
          className="profile-drawer-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setMenuOpen(false);
          }}
        >
          <aside
            className="profile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Profil dan menu"
          >
            <div className="drawer-head">
              <span>Akun</span>
              <button
                type="button"
                className="icon-button drawer-close"
                onClick={() => setMenuOpen(false)}
                aria-label="Tutup menu"
                title="Tutup"
              >
                <CloseIcon size={19} />
              </button>
            </div>

            <Link className="drawer-profile" to={`/u/${profile.handle}`}>
              <UserAvatar
                name={profile.displayName}
                photoURL={profile.photoURL}
                size="lg"
              />
              <span>
                <strong>{profile.displayName}</strong>
                <small>@{profile.handle}</small>
              </span>
            </Link>

            <nav className="drawer-nav" aria-label="Menu pengguna">
              <Link to="/soal">Kelola soal</Link>
              <Link to="/buat-ujian">Buat soal</Link>
              <Link to="/cari-soal">Temukan soal</Link>
              <Link to="/cari-profil">Cari profil</Link>
              <Link to="/tulis/baru">Buat catatan</Link>
              <Link to="/tulis">Catatan</Link>
              <Link to="/pesan" className="drawer-messages">
                Pesan
                {unread > 0 ? <span className="nav-badge">{unread}</span> : null}
              </Link>
              <Link to="/artikel">Artikel</Link>
              <Link to="/materi">Materi</Link>
              <Link to="/grup">Grup</Link>
              {profile.isAdmin ? <Link to="/admin">Admin</Link> : null}
            </nav>

            <div className="drawer-foot">
              <Link to="/pengaturan">Pengaturan</Link>
              <button type="button" className="link-button" onClick={handleSignOut}>
                Keluar
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      <main
        id="main"
        className={`container page ${
          location.pathname === "/" ? "home-page-shell" : ""
        }`}
      >
        {children ?? <Outlet />}
      </main>
    </>
  );
}
