import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getExam } from "../lib/db";
import { friendlyError } from "../lib/errors";
import type { Exam } from "../types";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";
import { QuestionImportForm } from "../components/QuestionImportForm";

export function AddQuestionsPage() {
  const { examId = "" } = useParams();
  const { profile } = useAuth();
  const [exam, setExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const loaded = await getExam(examId);
      setExam(loaded);
      if (!loaded) setError("Soal tidak ditemukan.");
    } catch (loadError) {
      setError(friendlyError(loadError));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Loading label="Menyiapkan form soal…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!exam) return <EmptyState title="Soal tidak ditemukan" />;
  if (!profile || profile.uid !== exam.ownerUid) {
    return (
      <Notice kind="error" title="Bukan soalmu">
        Halaman ini hanya untuk pembuat soal.{" "}
        <Link to={`/ujian/${exam.id}`}>Kembali ke soal</Link>.
      </Notice>
    );
  }

  return (
    <div>
      <Breadcrumbs
        items={[
          { label: "Beranda", to: "/" },
          { label: exam.title, to: `/ujian/${exam.id}` },
          { label: "Tambah soal" },
        ]}
      />
      <PageHeading
        title="Tambah soal"
        subtitle={`${exam.title} · ${exam.questionCount} soal`}
        actions={
          <>
            <Link className="button" to={`/ujian/${exam.id}/kelola`}>
              Kelola
            </Link>
            <Link className="button" to={`/ujian/${exam.id}`}>
              Lihat
            </Link>
          </>
        }
      />

      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <section className="form-page add-question-form">
        <QuestionImportForm
          exam={exam}
          profile={profile}
          onAdded={async (count) => {
            setNotice(`${count} soal ditambahkan.`);
            await load(true);
          }}
        />
      </section>
    </div>
  );
}
