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
      if (!loaded) setError("Ujian tidak ditemukan.");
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
  if (!exam) return <EmptyState title="Ujian tidak ditemukan" />;
  if (!profile || profile.uid !== exam.ownerUid) {
    return (
      <Notice kind="error" title="Bukan ujianmu">
        Halaman ini hanya untuk pembuat ujian.{" "}
        <Link to={`/ujian/${exam.id}`}>Kembali ke ujian</Link>.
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
        subtitle={`${exam.title} · ${exam.subjects.length} bagian · ${exam.questionCount} soal`}
        actions={
          <>
            <Link className="button" to={`/ujian/${exam.id}/kelola`}>
              Kelola ujian
            </Link>
            <Link className="button" to={`/ujian/${exam.id}`}>
              Lihat ujian
            </Link>
          </>
        }
      />

      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <div className="add-question-layout">
        <section className="form-page">
          <QuestionImportForm
            exam={exam}
            profile={profile}
            onAdded={async (count) => {
              setNotice(`${count} soal ditambahkan.`);
              await load(true);
            }}
          />
        </section>
        <aside className="help-panel">
          <h2>Format singkat</h2>
          <p>
            Tempelkan array JSON. Pilih bagian/mapel, jenis soal, lalu samakan
            jumlah soal dengan panjang array.
          </p>
          <ul className="plain-list">
            <li>LaTeX: <code>$x^2$</code> atau <code>$$...$$</code>.</li>
            <li>Teks Arab didukung dengan arah otomatis.</li>
            <li>Maksimal 40 soal per sekali simpan.</li>
            <li>Kunci jawaban tidak pernah dikirim ke peserta.</li>
          </ul>
          <Link className="button button-small" to="/format-soal">
            Buka referensi format lengkap
          </Link>
        </aside>
      </div>
    </div>
  );
}
