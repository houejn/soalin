import { Link } from "react-router-dom";
import { EmptyState } from "./Feedback";

export interface SubjectSummary {
  name: string;
  questionCount: number;
  examCount: number;
  score?: number;
  maxScore?: number;
}

export function SubjectGrid({ subjects }: { subjects: SubjectSummary[] }) {
  if (subjects.length === 0) {
    return (
      <EmptyState title="Belum ada mapel">
        Mapel muncul setelah ujian dibuat atau soal ditambahkan.
      </EmptyState>
    );
  }

  return (
    <div className="subject-grid">
      {subjects.map((subject) => {
        const progress =
          subject.maxScore && subject.maxScore > 0
            ? Math.round(((subject.score || 0) / subject.maxScore) * 100)
            : null;
        return (
          <Link
            className="subject-card"
            to={`/cari?q=${encodeURIComponent(subject.name)}`}
            key={subject.name}
          >
            <span className="subject-name">{subject.name}</span>
            <span className="subject-meta">
              {subject.questionCount} soal · {subject.examCount} ujian
            </span>
            {progress !== null ? (
              <span className="subject-progress">
                <span className="progress-track">
                  <span
                    className="progress-fill"
                    style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
                  />
                </span>
                <span>{progress}%</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}
