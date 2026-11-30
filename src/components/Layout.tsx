import { useEffect, useState, type FormEvent } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { initials } from "../lib/format";
import { ApiStatus } from "./ApiStatus";

export function Layout() {
  const { profile, signOutUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (location.pathname === "/cari") setQuery(params.get("q") || "");
  }, [location.pathname, location.search]);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    navigate(`/cari?q=${encodeURIComponent(value)}`);
  }

  async function handleSignOut() {
    await signOutUser();
    navigate("/masuk", { replace: true });
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Lewati ke konten
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/" aria-label="Soalin, beranda">
            <span className="brand-mark" aria-hidden="true">
              S
            </span>
            <span className="brand-text">
              <strong>Soalin</strong>
              <small>bank ujian &amp; penilaian AI</small>
            </span>
          </Link>

          <form className="site-search" onSubmit={handleSearch} role="search">
            <label className="sr-only" htmlFor="global-search">
              Cari soal, ujian, atau profil
            </label>
            <input
              id="global-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari ujian, mapel, examiner, teman…"
            />
            <button type="submit" className="button button-small">
              Cari
            </button>
          </form>

          <div className="account-box">
            {profile ? (
              <>
                <Link className="account-link" to={`/u/${profile.handle}`}>
                  <span className="avatar avatar-small">
                    {profile.photoURL ? (
                      <img src={profile.photoURL} alt="" referrerPolicy="no-referrer" />
                    ) : (
                      initials(profile.displayName)
                    )}
                  </span>
                  <span>
                    <strong>{profile.displayName}</strong>
                    <small>@{profile.handle}</small>
                  </span>
                </Link>
                <button
                  type="button"
                  className="button button-quiet button-small"
                  onClick={handleSignOut}
                >
                  Keluar
                </button>
              </>
            ) : null}
          </div>
        </div>

        <nav className="site-nav" aria-label="Navigasi utama">
          <div className="nav-inner">
            <NavLink to="/" end>
              Beranda
            </NavLink>
            <NavLink to="/cari">Cari</NavLink>
            <NavLink to="/format-soal">Format soal</NavLink>
            {profile ? <NavLink to={`/u/${profile.handle}`}>Profil</NavLink> : null}
            <NavLink to="/pengaturan">Pengaturan</NavLink>
            {profile?.role === "examiner" ? (
              <Link to="/#buat-ujian">Buat ujian</Link>
            ) : null}
          </div>
        </nav>
      </header>

      <main id="main" className="container page">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <span>
            Soalin · data tersimpan di Firebase · penilaian jawaban memakai
            DeepSeek
          </span>
          <ApiStatus />
        </div>
      </footer>
    </>
  );
}
