import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getCollection, getExamsByIds } from "../lib/db";
import { friendlyError, logError } from "../lib/errors";
import type { Collection, Exam } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";
import { PageHeading } from "../components/PageHeading";

export function CollectionPage() {
  const { collectionId = "" } = useParams();
  const { profile } = useAuth();
  const [collection, setCollection] = useState<Collection | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const found = await getCollection(collectionId);
      setCollection(found);
      if (found) setExams(await getExamsByIds(found.examIds));
    } catch (loadError) {
      logError("collection", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [collectionId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Loading label="Memuat koleksi…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!collection) return <EmptyState title="Koleksi tidak ditemukan" />;

  return (
    <div>
      <PageHeading
        title={collection.title}
        subtitle={
          <>
            {exams.length} set soal ·{" "}
            {collection.bySoalin
              ? "By Soalin"
              : `oleh @${collection.ownerHandle || collection.ownerName}`}
            {collection.featured ? " · Disematkan admin" : ""}
          </>
        }
      />
      {collection.description ? (
        <p className="muted">{collection.description}</p>
      ) : null}
      {exams.length === 0 ? (
        <EmptyState title="Belum ada soal dalam koleksi ini" />
      ) : (
        <ul className="exam-list">
          {exams.map((exam) => (
            <ExamRow
              key={exam.id}
              exam={exam}
              owner={exam.ownerUid === profile?.uid}
            />
          ))}
        </ul>
      )}
      <p className="collection-back">
        <Link className="small" to="/cari-soal">
          Kembali ke Temukan soal
        </Link>
      </p>
    </div>
  );
}
