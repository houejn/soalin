import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="notfound">
      <h1>Halaman tidak ditemukan</h1>
      <p>
        Alamat yang kamu buka tidak tersedia. Kembali ke beranda atau gunakan
        pencarian.
      </p>
      <p>
        <Link className="button" to="/">
          Kembali ke beranda
        </Link>
      </p>
    </div>
  );
}
