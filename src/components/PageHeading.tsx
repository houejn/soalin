import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Breadcrumbs } from "./Breadcrumbs";

const LINKABLE = new Set([
  "/admin",
  "/artikel",
  "/materi",
  "/grup",
  "/pesan",
  "/tulis",
  "/cari-soal",
  "/cari-profil",
  "/format-soal",
  "/pengaturan",
  "/soal",
]);

const LABELS: Record<string, string> = {
  admin: "Admin",
  artikel: "Artikel",
  materi: "Materi",
  grup: "Grup",
  pesan: "Pesan",
  tulis: "Catatan",
  ujian: "Soal",
  hasil: "Hasil",
  kerjakan: "Kerjakan",
  "cari-soal": "Temukan soal",
  "cari-profil": "Cari profil",
  koleksi: "Koleksi",
  soal: "Kelola soal",
  "format-soal": "Format soal",
  pengaturan: "Pengaturan",
  baru: "Baru",
  kelola: "Kelola",
  "tambah-soal": "Tambah soal",
  edit: "Edit",
};

function crumbs(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  const items: Array<{ label: string; to?: string }> = [
    { label: "Beranda", to: "/" },
  ];
  let current = "";
  segments.forEach((segment, index) => {
    current += `/${segment}`;
    const label = LABELS[segment];
    if (label) {
      items.push({
        label,
        to:
          index < segments.length - 1 && LINKABLE.has(current)
            ? current
            : undefined,
      });
    } else if (
      segment.length < 12 &&
      /^[a-z0-9-]+$/i.test(segment) &&
      index === segments.length - 1
    ) {
      items.push({ label: "Detail" });
    }
  });
  return items.length > 1 ? items : [];
}

export function PageHeading({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  const location = useLocation();
  const items = crumbs(location.pathname);

  return (
    <div className="page-heading-wrap">
      {items.length > 0 ? <Breadcrumbs items={items} /> : null}
      <div className="page-heading">
        <div>
          <h1>{title}</h1>
          {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
        </div>
        {actions ? <div className="page-actions">{actions}</div> : null}
      </div>
    </div>
  );
}
