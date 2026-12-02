import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { listPublishedMaterials } from "../lib/db";
import { blocksPlainText, firstImage } from "../lib/content";
import { formatDate, truncate } from "../lib/format";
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
    listPublishedMaterials(80)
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
        subtitle="Materi pelajaran yang disusun admin."
      />
      {loading ? (
        <Loading label="Memuat materi…" />
      ) : materials.length === 0 ? (
        <EmptyState title="Belum ada materi" />
      ) : (
        Object.entries(grouped).map(([category, items]) => (
          <section className="material-category" key={category}>
            <h2 className="material-category-title">{category}</h2>
            <div className="material-grid">
              {items.map((item) => {
                const image = firstImage(item.blocks);
                return (
                  <Link
                    className="material-card"
                    to={`/materi/${item.id}`}
                    key={item.id}
                  >
                    {image ? (
                      <img
                        className="material-thumb"
                        src={image}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <img
                        className="material-thumb material-thumb-logo"
                        src="/soalin-logo.svg"
                        alt=""
                        loading="lazy"
                      />
                    )}
                    <div>
                      <span className="small-label">
                        {formatDate(item.createdAt)}
                      </span>
                      <h3>{item.title}</h3>
                      <p>
                        {truncate(
                          item.excerpt ||
                            blocksPlainText(item.blocks) ||
                            "Materi pelajaran.",
                          130,
                        )}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))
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
