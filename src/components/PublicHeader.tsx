import { Link } from "react-router-dom";

export function PublicHeader() {
  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Link to="/" className="brand">
          Soalin
        </Link>
        <nav className="public-nav" aria-label="Navigasi publik">
          <a href="/#tentang">Tentang</a>
          <a href="/#panduan">Panduan</a>
          <Link to="/artikel">Artikel</Link>
          <Link className="button button-small" to="/masuk">
            Masuk
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-footer-inner">
        <span>Soalin</span>
        <span>
          <a href="/#tentang">Tentang</a>
          <a href="/#panduan">Panduan</a>
          <Link to="/artikel">Artikel</Link>
          <Link to="/masuk">Masuk</Link>
        </span>
      </div>
    </footer>
  );
}
