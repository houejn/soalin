import { statusLabel } from "../../shared/grading.js";

export function ScoreBadge({
  score,
  maxScore,
  status,
}: {
  score: number;
  maxScore: number;
  status?: string;
}) {
  return (
    <span className={`score-badge score-${status || (score >= maxScore ? "correct" : score > 0 ? "partial" : "wrong")}`}>
      <strong>
        {score}/{maxScore}
      </strong>
      {status ? <span>{statusLabel(status)}</span> : null}
    </span>
  );
}
