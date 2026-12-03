import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  deleteCollection,
  listOwnedCollections,
  listOwnedExams,
} from "../lib/db";
import { friendlyError, logError } from "../lib/errors";
import type { Collection, Exam } from "../types";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { ExamRow } from "../components/ExamRow";
import { PageHeading } from "../components/PageHeading";
import { Toast } from "../components/Toast";

export function ManageQuestionsPage() {
  const { profile } = useAuth();
  const [exams, setExams] = useState<Exam[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      const [ownedExams, ownedCollections] = await Promise.all([
        listOwnedExams(profile.uid),
        listOwnedCollections(profile.uid),
      ]);
      setExams(ownedExams);
      setCollections(ownedCollections);
    } catch (loadError) {
      logError("manage-questions", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    void load();
  }, [load]);

  async function removeCollection(collection: Collection) {
    try {
      await deleteCollection(collection.id);
      setToast("Koleksi dihapus.");
      await load();
    } catch (deleteError) {
      setToast(friendlyError(deleteError));
    }
  }

  if (loading) return <Loading label="Memuat soal…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!profile) return null;

  return (
    <div className="manage-questions-page">
      <PageHeading
        title="Kelola soal"
        subtitle="Semua set soal dan koleksi milikmu."
        actions={
          <>
            <Link className="button" to="/buat-ujian">
              Buat soal
            </Link>
            <Link className="button button-primary" to="/koleksi/baru">
              Buat koleksi
            </Link>
          </>
        }
      />

      <section className="home-section">
        <div className="section-head">
          <h2>Set soal</h2>
          <span className="muted small">{exams.length}</span>
        </div>
        {exams.length === 0 ? (
          <EmptyState title="Belum ada set soal">
            <Link to="/buat-ujian">Buat soal pertama.</Link>
          </EmptyState>
        ) : (
          <ul className="exam-list">
            {exams.map((exam) => (
              <ExamRow key={exam.id} exam={exam} owner />
            ))}
          </ul>
        )}
      </section>

      <section className="home-section">
        <div className="section-head">
          <h2>Koleksi</h2>
          <span className="muted small">{collections.length}</span>
        </div>
        {collections.length === 0 ? (
          <p className="empty-line">
            Belum ada koleksi.{" "}
            <Link to="/koleksi/baru">Buat koleksi dari set soalmu.</Link>
          </p>
        ) : (
          <div className="manage-list">
            {collections.map((collection) => (
              <div className="manage-row" key={collection.id}>
                <div>
                  <h3>
                    <Link to={`/koleksi/${collection.id}`}>
                      {collection.title}
                    </Link>
                  </h3>
                  <p className="muted small">
                    {collection.examIds.length} set soal
                    {collection.featured ? " · Disematkan admin" : ""}
                  </p>
                </div>
                <div className="row-actions">
                  <Link className="small" to={`/koleksi/${collection.id}`}>
                    Lihat
                  </Link>
                  <button
                    type="button"
                    className="link-button danger-link"
                    onClick={() => void removeCollection(collection)}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <Toast message={toast} onClose={() => setToast("")} />
    </div>
  );
}
