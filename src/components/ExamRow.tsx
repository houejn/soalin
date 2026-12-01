import { Link } from "react-router-dom";
import type { Attempt, Exam } from "../types";

export function ExamRow({
  exam,
  attempt,
  owner = false,
}: {
  exam: Exam;
  attempt?: Attempt;
  owner?: boolean;
}) {
  const sectionLabel =
    exam.mode === "grouped"
      ? `${exam.subjects.length} bagian`
      : exam.subjects[0]?.name || "1 mapel";

  return (
    <li className="exam-row">
      <div className="exam-row-main">
        <h3>
          <Link to={`/ujian/${exam.id}`}>{exam.title}</Link>
        </h3>
        <p className="meta-line">
          {owner ? <span>Milikmu</span> : <span>{exam.ownerName}</span>}
          <span>{exam.questionCount} soal</span>
          <span>{sectionLabel}</span>
          {exam.visibility === "unlisted" ? <span>Tautan saja</span> : null}
        </p>
      </div>
      <div className="exam-row-actions">
        {owner ? (
          <Link className="button button-small" to={`/ujian/${exam.id}/kelola`}>
            Kelola
          </Link>
        ) : attempt?.status === "in_progress" ? (
          <Link
            className="button button-primary button-small"
            to={`/kerjakan/${attempt.id}`}
          >
            Lanjutkan
          </Link>
        ) : attempt?.status === "graded" ? (
          <Link className="button button-small" to={`/hasil/${attempt.id}`}>
            Lihat hasil
          </Link>
        ) : (
          <Link className="button button-small" to={`/ujian/${exam.id}`}>
            Buka
          </Link>
        )}
      </div>
    </li>
  );
}
