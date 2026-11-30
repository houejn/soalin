import { Link } from "react-router-dom";
import { QUESTION_TYPES } from "../../shared/question-types.js";
import type { Attempt, Exam, QuestionType } from "../types";
import {
  formatDurationMinutes,
  percentage,
  plural,
  truncate,
} from "../lib/format";

function TypeSummary({ exam }: { exam: Exam }) {
  const parts = QUESTION_TYPES.filter(
    (type) => (exam.typeCounts?.[type.id as QuestionType] || 0) > 0,
  ).map(
    (type) => `${type.short} ${exam.typeCounts[type.id as QuestionType]}`,
  );
  return <span>{parts.length > 0 ? parts.join(" · ") : "Belum ada soal"}</span>;
}

export function ExamRow({
  exam,
  attempt,
  owner = false,
}: {
  exam: Exam;
  attempt?: Attempt;
  owner?: boolean;
}) {
  const subjectText =
    exam.subjects.length > 0
      ? exam.subjects.map((subject) => subject.name).join(" · ")
      : "Tanpa mapel";

  return (
    <li className="exam-row">
      <div className="exam-row-main">
        <h3>
          <Link to={`/ujian/${exam.id}`}>{exam.title}</Link>
        </h3>
        <p className="meta-line">
          {owner ? (
            <span>Milikmu</span>
          ) : (
            <span>
              Examiner:{" "}
              <Link to={`/u/${exam.ownerHandle}`}>{exam.ownerName}</Link>
            </span>
          )}
          <span>{plural(exam.questionCount, "soal", "soal")}</span>
          <span>{plural(exam.maxScore, "poin", "poin")}</span>
          <span>{formatDurationMinutes(exam.durationMinutes)}</span>
          {exam.visibility === "unlisted" ? <span>Tautan saja</span> : null}
        </p>
        <p className="meta-line meta-subjects">
          <span>{truncate(subjectText, 130)}</span>
          <TypeSummary exam={exam} />
        </p>
        {attempt?.status === "in_progress" ? (
          <p className="meta-line status-inline">
            Sedang dikerjakan · {Object.keys(attempt.answers || {}).length}/
            {attempt.questionCount} terjawab
          </p>
        ) : null}
        {attempt?.status === "graded" ? (
          <p className="meta-line status-inline">
            Hasil terakhir: {attempt.score}/{attempt.maxScore} (
            {percentage(attempt.score || 0, attempt.maxScore)}%)
          </p>
        ) : null}
      </div>
      <div className="exam-row-actions">
        {owner ? (
          <>
            <Link className="button button-small" to={`/ujian/${exam.id}/kelola`}>
              Kelola
            </Link>
            <Link className="button button-small" to={`/ujian/${exam.id}`}>
              Lihat
            </Link>
          </>
        ) : attempt?.status === "in_progress" ? (
          <Link
            className="button button-primary button-small"
            to={`/kerjakan/${attempt.id}`}
          >
            Lanjutkan
          </Link>
        ) : attempt?.status === "graded" ? (
          <>
            <Link
              className="button button-small"
              to={`/hasil/${attempt.id}`}
            >
              Lihat hasil
            </Link>
            <Link className="button button-small" to={`/ujian/${exam.id}`}>
              Ulangi
            </Link>
          </>
        ) : (
          <Link
            className="button button-primary button-small"
            to={`/ujian/${exam.id}`}
          >
            Buka
          </Link>
        )}
      </div>
    </li>
  );
}
