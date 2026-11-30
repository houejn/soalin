import {
  getTypeLabel,
  isObjectiveType,
  isSubjectiveType,
} from "./question-types.js";

export const MAX_STORED_ANSWER_LENGTH = 4000;

export function lettersForIndices(indices) {
  return [...new Set(indices)]
    .sort((a, b) => a - b)
    .map((index) => String.fromCharCode(65 + Number(index)))
    .join(", ");
}

export function optionText(question, index) {
  const options = Array.isArray(question.options) ? question.options : [];
  const numeric = Number(index);
  if (!Number.isInteger(numeric) || !options[numeric]) return "";
  return `${String.fromCharCode(65 + numeric)}. ${options[numeric]}`;
}

function normalizeIndex(value, size) {
  if (typeof value === "number" && Number.isInteger(value)) {
    return value >= 0 && value < size ? value : null;
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    const index = Number(trimmed);
    return index >= 0 && index < size ? index : null;
  }
  if (/^[A-Za-z]$/.test(trimmed)) {
    const index = trimmed.toUpperCase().charCodeAt(0) - 65;
    return index >= 0 && index < size ? index : null;
  }
  return null;
}

export function normalizeAnswer(question, raw) {
  if (!question) return undefined;

  if (question.type === "multiple_choice") {
    const size = question.options?.length || 0;
    const index = normalizeIndex(raw, size);
    return index === null ? undefined : String(index);
  }

  if (question.type === "multiple_choice_complex") {
    if (!Array.isArray(raw)) return [];
    const size = question.options?.length || 0;
    const values = raw
      .map((item) => normalizeIndex(item, size))
      .filter((item) => item !== null);
    return [...new Set(values)].sort((a, b) => a - b);
  }

  if (question.type === "matching") {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const leftSize = question.left?.length || 0;
    const rightSize = question.right?.length || 0;
    const matches = {};
    for (const [leftRaw, rightRaw] of Object.entries(raw)) {
      const leftIndex = normalizeIndex(leftRaw, leftSize);
      const rightIndex = normalizeIndex(rightRaw, rightSize);
      if (leftIndex !== null && rightIndex !== null) {
        matches[String(leftIndex)] = String(rightIndex);
      }
    }
    return matches;
  }

  if (question.type === "true_false") {
    if (typeof raw === "boolean") return raw;
    if (typeof raw === "string") {
      const value = raw.trim().toLocaleLowerCase("id-ID");
      if (["true", "benar", "b", "1"].includes(value)) return true;
      if (["false", "salah", "s", "0"].includes(value)) return false;
    }
    return undefined;
  }

  if (question.type === "short_answer" || question.type === "essay") {
    if (typeof raw !== "string") return "";
    return raw
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
      .slice(0, MAX_STORED_ANSWER_LENGTH)
      .trim();
  }

  return undefined;
}

export function isBlankAnswer(question, answer) {
  if (question.type === "multiple_choice_complex") {
    return !Array.isArray(answer) || answer.length === 0;
  }
  if (question.type === "matching") {
    return (
      !answer ||
      typeof answer !== "object" ||
      Object.values(answer).filter(Boolean).length === 0
    );
  }
  if (question.type === "true_false") {
    return typeof answer !== "boolean";
  }
  if (question.type === "multiple_choice") {
    return answer === undefined || answer === null || answer === "";
  }
  return !String(answer ?? "").trim();
}

export function statusForScore(score, maxScore, blank = false) {
  if (blank) return "blank";
  if (maxScore > 0 && score >= maxScore) return "correct";
  if (score > 0) return "partial";
  return "wrong";
}

export function statusLabel(status) {
  switch (status) {
    case "correct":
      return "Benar";
    case "partial":
      return "Sebagian";
    case "wrong":
      return "Salah";
    case "blank":
      return "Kosong";
    default:
      return "Dinilai";
  }
}

function matchingAnswerText(question, answer) {
  const lines = (question.left || []).map((left, leftIndex) => {
    const rightIndex = answer?.[String(leftIndex)];
    const right =
      rightIndex === undefined ? "" : question.right?.[Number(rightIndex)] || "";
    return `${left} → ${right || "(belum dipasangkan)"}`;
  });
  return lines.join("\n");
}

export function answerToText(question, answer) {
  if (isBlankAnswer(question, answer)) return "(kosong)";
  switch (question.type) {
    case "multiple_choice":
      return optionText(question, answer) || "(kosong)";
    case "multiple_choice_complex":
      return (answer || [])
        .map((index) => optionText(question, index))
        .filter(Boolean)
        .join("\n");
    case "matching":
      return matchingAnswerText(question, answer);
    case "true_false":
      return answer === true ? "Benar" : "Salah";
    default:
      return String(answer ?? "");
  }
}

export function correctAnswerText(question, key) {
  if (!question || !key) return "";
  switch (question.type) {
    case "multiple_choice":
      return optionText(question, key.correctIndex) || "(kunci belum diisi)";
    case "multiple_choice_complex":
      return (key.correctIndices || [])
        .map((index) => optionText(question, index))
        .filter(Boolean)
        .join("\n");
    case "matching": {
      const lines = (question.left || []).map((left, leftIndex) => {
        const rightIndex = key.matches?.[String(leftIndex)];
        const right =
          rightIndex === undefined ? "" : question.right?.[Number(rightIndex)] || "";
        return `${left} → ${right}`;
      });
      return lines.join("\n");
    }
    case "true_false":
      return key.correctBoolean === true ? "Benar" : "Salah";
    case "short_answer":
      return key.reference || (key.accepted || []).join(" / ") || "";
    case "essay":
      return key.reference || "";
    default:
      return "";
  }
}

export function gradeObjective(question, key, rawAnswer) {
  if (!isObjectiveType(question.type)) return null;
  const answer = normalizeAnswer(question, rawAnswer);
  if (isBlankAnswer(question, answer)) {
    return {
      score: 0,
      status: "blank",
      correctAnswer: correctAnswerText(question, key),
      feedback: "Tidak dijawab.",
      source: "blank",
    };
  }

  let score = 0;
  if (question.type === "multiple_choice") {
    const correct =
      String(key.correctIndex) === String(answer) ? question.points : 0;
    score = correct;
  } else if (question.type === "multiple_choice_complex") {
    const correct = new Set((key.correctIndices || []).map(String));
    const selected = new Set((answer || []).map(String));
    const hits = [...selected].filter((item) => correct.has(item)).length;
    const wrong = [...selected].filter((item) => !correct.has(item)).length;
    if (hits === correct.size && wrong === 0) {
      score = question.points;
    } else if (correct.size > 0) {
      const ratio = Math.max(0, (hits - wrong) / correct.size);
      score = Math.min(question.points, Math.round(ratio * question.points));
    }
  } else if (question.type === "matching") {
    const leftCount = question.left?.length || 0;
    let hits = 0;
    for (let index = 0; index < leftCount; index += 1) {
      if (
        answer?.[String(index)] !== undefined &&
        String(answer[String(index)]) === String(key.matches?.[String(index)])
      ) {
        hits += 1;
      }
    }
    score =
      leftCount > 0
        ? Math.min(
            question.points,
            Math.round((hits / leftCount) * question.points),
          )
        : 0;
  } else if (question.type === "true_false") {
    score = answer === key.correctBoolean ? question.points : 0;
  }

  return {
    score: Math.max(0, Math.min(question.points, score)),
    status: statusForScore(score, question.points, false),
    correctAnswer: correctAnswerText(question, key),
    feedback: "",
    source: "objective",
  };
}

export function reviewQuestionSnapshot(question, key) {
  return {
    id: question.id,
    order: question.order,
    subjectId: question.subjectId,
    subjectName: question.subjectName,
    type: question.type,
    typeLabel: getTypeLabel(question.type),
    prompt: question.prompt,
    options: question.options || [],
    left: question.left || [],
    right: question.right || [],
    points: question.points,
    correctAnswer: correctAnswerText(question, key),
    explanation: key?.explanation || "",
    rubric: key?.rubric || [],
  };
}

export function overallFeedback(percentage, weakSubjects = []) {
  const rounded = Math.round(percentage);
  if (rounded >= 90) {
    return "Pemahaman sangat baik. Pertahankan ketelitian dan tinjau kembali soal yang belum sempurna.";
  }
  if (rounded >= 75) {
    return "Pemahaman baik. Periksa kembali bagian yang masih keliru agar hasilnya lebih stabil.";
  }
  if (rounded >= 60) {
    return "Sudah cukup, tetapi beberapa konsep masih perlu dilatih. Pelajari kembali pembahasan pada soal yang bernilai rendah.";
  }
  if (weakSubjects.length > 0) {
    return `Perlu latihan tambahan, terutama pada ${weakSubjects.slice(0, 2).join(" dan ")}. Baca ulang materi lalu kerjakan ujian lagi.`;
  }
  return "Perlu latihan tambahan. Pelajari kembali materi dan pembahasan soal, lalu coba kerjakan ulang.";
}

export function isQuestionAnswered(question, answer) {
  return !isBlankAnswer(question, normalizeAnswer(question, answer));
}

export { isObjectiveType, isSubjectiveType };
