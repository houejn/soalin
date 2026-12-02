import { Link } from "react-router-dom";
import { BrandLogo } from "./BrandLogo";

export function PublicHeader() {
  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Link to="/" className="brand" aria-label="Soalin, beranda">
          <BrandLogo />
        </Link>
        <nav className="public-nav" aria-label="Navigasi publik">
          <a href="/#tentang">Tentang</a>
          <a href="/#panduan">Panduan</a>
          <Link to="/artikel">Artikel</Link>
          <Link to="/materi">Materi</Link>
          <Link className="button button-small" to="/masuk">
            Masuk
          </Link>
        </nav>
      </div>
    </header>
  );
}


