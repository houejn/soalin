import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { listPublishedMaterials } from "../lib/db";
import { blocksPlainText } from "../lib/content";
import { truncate } from "../lib/format";
import type { Article } from "../types";
import { EmptyState, Loading } from "../components/Feedback";
import { Layout } from "../components/Layout";
import { PageHeading } from "../components/PageHeading";
import { PublicHeader } from "../components/PublicHeader";

export function MaterialsPage() {
  const { status } = useAuth();
  const [materials, setMaterials] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listPublishedMaterials(120)
      .then(setMaterials)
      .catch(() => setMaterials([]))
      .finally(() => setLoading(false));
  }, []);

  const grouped = materials.reduce<Record<string, Article[]>>((acc, item) => {
    const key = item.category.trim() || "Lainnya";
    acc[key] = [...(acc[key] || []), item];
    return acc;
  }, {});

  const body = (
    <div className="materials-page">
      <PageHeading
        title="By Soalin"
        subtitle="Materi pelajaran tersusun per kategori."
      />
      {loading ? (
        <Loading label="Memuat materi…" />
      ) : materials.length === 0 ? (
        <EmptyState title="Belum ada materi" />
      ) : (
        <div className="material-category-grid">
          {Object.entries(grouped).map(([category, items]) => (
            <section className="material-category" key={category}>
              <div className="material-category-head">
                <h2>{category}</h2>
                <span className="muted small">{items.length}</span>
              </div>
              <ul className="material-link-list">
                {items.slice(0, 10).map((item) => (
                  <li key={item.id}>
                    <Link to={`/materi/${item.id}`}>{item.title}</Link>
                  </li>
                ))}
              </ul>
              {items.length > 10 ? (
                <details className="material-more">
                  <summary>Selengkapnya ({items.length - 10})</summary>
                  <ul className="material-link-list">
                    {items.slice(10).map((item) => (
                      <li key={item.id}>
                        <Link to={`/materi/${item.id}`}>
                          {item.title}
                          <small className="muted">
                            {truncate(
                              blocksPlainText(item.blocks) || item.excerpt,
                              70,
                            )}
                          </small>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </section>
          ))}
        </div>
      )}
    </div>
  );

  if (status === "ready") return <Layout>{body}</Layout>;
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="container page">{body}</main>
    </div>
  );
}
