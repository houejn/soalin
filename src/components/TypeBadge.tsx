import { getTypeLabel, getTypeShort } from "../../shared/question-types.js";
import type { QuestionType } from "../types";

export function TypeBadge({ type }: { type: QuestionType }) {
  return (
    <span className={`type-badge type-${type}`} title={getTypeLabel(type)}>
      {getTypeShort(type)}
    </span>
  );
}
