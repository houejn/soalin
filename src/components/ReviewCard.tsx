import type { ReviewItem } from "../types";
import { RichText } from "./RichText";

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
      <div className="review-question-row">
        <span className="review-number">{index + 1}</span>
        <div className="review-prompt">
          <RichText text={item.prompt} />
        </div>
      </div>

      <div className="review-answer-grid">
        <div>
          <h4>Jawabanmu</h4>
          <div className={`answer-block status-text-${item.status}`}>
            <RichText text={studentAnswer} />
          </div>
        </div>
        <div>
          <h4>Kunci / acuan</h4>
          <div className="answer-block">
            <RichText text={correctAnswer} />
          </div>
        </div>
      </div>

      {item.rubric?.length > 0 ? (
        <div className="review-rubric">
          <h4>Rubrik</h4>
          <ul>
            {item.rubric.map((rubric) => (
              <li key={rubric}>
                <RichText text={rubric} inline />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="review-feedback">
        <h4>Umpan balik</h4>
        <p>
          <RichText text={item.feedback || "Belum ada umpan balik."} />
        </p>
      </div>

      {item.explanation ? (
        <blockquote className="review-explanation">
          <RichText text={item.explanation} />
        </blockquote>
      ) : null}
    </article>
  );
}
