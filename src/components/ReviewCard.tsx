import { statusLabel } from "../../shared/grading.js";
import type { ReviewItem } from "../types";
import { ScoreBadge } from "./ScoreBadge";
import { TypeBadge } from "./TypeBadge";

export function ReviewCard({
  item,
  index,
}: {
  item: ReviewItem;
  index: number;
}) {
  const studentAnswer = item.studentAnswerText || "(kosong)";
  const correctAnswer = item.correctAnswer || "(kunci tidak tersedia)";

  return (
    <article className="review-item">
      <div className="review-head">
        <div className="review-number">Soal {index + 1}</div>
        <div className="review-tags">
          <TypeBadge type={item.type} />
          <span className="muted small">{item.subjectName}</span>
          <ScoreBadge
            score={item.score}
            maxScore={item.points}
            status={item.status}
          />
        </div>
      </div>

      <div className="review-prompt">{item.prompt}</div>

      <div className="review-answer-grid">
        <div>
          <h4>Jawabanmu</h4>
          <pre className={`answer-block status-text-${item.status}`}>
            {studentAnswer}
          </pre>
        </div>
        <div>
          <h4>Kunci / acuan</h4>
          <pre className="answer-block">{correctAnswer}</pre>
        </div>
      </div>

      {item.rubric?.length > 0 ? (
        <div className="review-rubric">
          <h4>Rubrik</h4>
          <ul>
            {item.rubric.map((rubric) => (
              <li key={rubric}>{rubric}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="review-feedback">
        <h4>Umpan balik</h4>
        <p>{item.feedback || "Belum ada umpan balik."}</p>
        <p className="muted small">
          {item.source === "ai"
            ? "Dinilai AI"
            : item.source === "objective"
              ? "Dinilai otomatis dari kunci"
              : "Tidak dijawab"}{" "}
          · {statusLabel(item.status)}
        </p>
      </div>

      {item.explanation ? (
        <div className="review-explanation">
          <h4>Pembahasan</h4>
          <p>{item.explanation}</p>
        </div>
      ) : null}
    </article>
  );
}
