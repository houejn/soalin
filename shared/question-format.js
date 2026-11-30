import {
  getQuestionType,
  isQuestionType,
  MAX_EXAM_QUESTIONS,
  MAX_IMPORT_QUESTIONS,
} from "./question-types.js";

export const DEFAULT_POINTS = {
  multiple_choice: 1,
  multiple_choice_complex: 2,
  matching: 2,
  true_false: 1,
  short_answer: 2,
  essay: 5,
};

export const MAX_OPTIONS = 10;
export const MAX_MATCH_ITEMS = 10;
export const MAX_PROMPT_LENGTH = 4000;
export const MAX_ANSWER_LENGTH = 6000;
export const MAX_EXPLANATION_LENGTH = 2500;
export const MAX_POINTS_PER_QUESTION = 20;
export const MAX_RUBRIC_ITEMS = 8;

export class QuestionImportError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = "QuestionImportError";
    this.details = details;
  }
}

const SAMPLES = {
  multiple_choice: {
    question: "Hasil dari 12 × 8 adalah ...",
    options: ["86", "96", "108", "112"],
    answer: "B",
    points: 1,
    explanation: "12 × 8 = 96.",
  },
  multiple_choice_complex: {
    question: "Manakah bilangan berikut yang termasuk bilangan prima?",
    options: ["2", "4", "7", "9", "11"],
    answers: ["A", "C", "E"],
    points: 3,
    explanation: "Bilangan prima pada daftar adalah 2, 7, dan 11.",
  },
  matching: {
    question: "Pasangkan negara dengan ibu kotanya.",
    left: ["Indonesia", "Jepang", "Prancis"],
    right: ["Tokyo", "Jakarta", "Paris"],
    answers: {
      Indonesia: "Jakarta",
      Jepang: "Tokyo",
      Prancis: "Paris",
    },
    points: 3,
    explanation: "Indonesia–Jakarta, Jepang–Tokyo, Prancis–Paris.",
  },
  true_false: {
    question: "Air murni membeku pada suhu 0 °C pada tekanan 1 atmosfer.",
    answer: true,
    points: 1,
    explanation: "Pada tekanan 1 atm, titik beku air adalah 0 °C.",
  },
  short_answer: {
    question: "Ibu kota Provinsi Jawa Barat adalah ...",
    answer: "Bandung",
    accepted: ["Kota Bandung", "Bandung"],
    points: 2,
    explanation: "Ibu kota Jawa Barat adalah Bandung.",
  },
  essay: {
    question:
      "Jelaskan dua cara yang dapat dilakukan siswa untuk menghemat air di sekolah.",
    reference:
      "Jawaban yang baik menyebutkan dua cara konkret, misalnya mematikan keran setelah digunakan dan melaporkan keran yang bocor. Jawaban juga dapat menjelaskan alasan tindakan tersebut.",
    rubric: [
      "Menyebutkan dua cara menghemat air yang relevan (3 poin).",
      "Menjelaskan alasan atau dampak tindakan dengan jelas (2 poin).",
    ],
    points: 5,
    explanation:
      "Penilaian menekankan ketepatan ide, bukan panjang jawaban.",
  },
};

export function getSampleQuestion(type) {
  const sample = SAMPLES[type];
  if (!sample) {
    throw new QuestionImportError(
      "Jenis soal tidak dikenal. Pilih jenis soal yang tersedia.",
    );
  }
  return JSON.parse(JSON.stringify(sample));
}

export function makeSamples(type, count) {
  const total = Math.max(1, Math.min(Number(count) || 1, MAX_IMPORT_QUESTIONS));
  const base = getSampleQuestion(type);
  return Array.from({ length: total }, (_, index) => {
    const item = JSON.parse(JSON.stringify(base));
    if (total > 1) {
      item.question = `${item.question} (contoh ${index + 1})`;
    }
    return item;
  });
}

export function formatHelpFor(type) {
  const questionType = getQuestionType(type);
  if (!questionType) return "";
  return questionType.description;
}

function cleanText(value, label, maxLength, required = true) {
  if (typeof value !== "string") {
    if (required) {
      throw new QuestionImportError(`${label} harus berupa teks.`);
    }
    return "";
  }
  const text = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .trim();
  if (required && !text) {
    throw new QuestionImportError(`${label} tidak boleh kosong.`);
  }
  if (text.length > maxLength) {
    throw new QuestionImportError(
      `${label} terlalu panjang (maksimal ${maxLength} karakter).`,
    );
  }
  return text;
}

function cleanStringArray(value, label, options = {}) {
  const {
    min = 1,
    max = MAX_OPTIONS,
    unique = true,
    maxLength = 500,
  } = options;
  if (!Array.isArray(value)) {
    throw new QuestionImportError(`${label} harus berupa array teks.`);
  }
  const items = value.map((item, index) =>
    cleanText(item, `${label} butir ${index + 1}`, maxLength),
  );
  if (items.length < min || items.length > max) {
    throw new QuestionImportError(
      `${label} harus berisi ${min}–${max} butir.`,
    );
  }
  if (unique) {
    const lowered = items.map((item) => item.toLocaleLowerCase("id-ID"));
    if (new Set(lowered).size !== items.length) {
      throw new QuestionImportError(`${label} tidak boleh berisi duplikat.`);
    }
  }
  return items;
}

function cleanPoints(value, type) {
  if (value === undefined || value === null || value === "") {
    return DEFAULT_POINTS[type] || 1;
  }
  const points = Number(value);
  if (
    !Number.isInteger(points) ||
    points < 1 ||
    points > MAX_POINTS_PER_QUESTION
  ) {
    throw new QuestionImportError(
      `Poin harus bilangan bulat 1–${MAX_POINTS_PER_QUESTION}.`,
    );
  }
  return points;
}

function letterToIndex(value, size, label) {
  const letter = cleanText(value, label, 3).toUpperCase();
  if (!/^[A-Z]$/.test(letter)) {
    throw new QuestionImportError(
      `${label} harus berupa satu huruf pilihan (A, B, C, ...).`,
    );
  }
  const index = letter.charCodeAt(0) - 65;
  if (index < 0 || index >= size) {
    throw new QuestionImportError(
      `${label} merujuk pilihan yang tidak ada. Tersedia A–${String.fromCharCode(64 + size)}.`,
    );
  }
  return index;
}

function cleanBoolean(value) {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLocaleLowerCase("id-ID");
    if (["benar", "true", "b", "1"].includes(normalized)) return true;
    if (["salah", "false", "s", "0"].includes(normalized)) return false;
  }
  throw new QuestionImportError(
    "Jawaban benar/salah harus berupa boolean true atau false.",
  );
}

function normalizeSubject(raw, selectedSubject) {
  if (raw === undefined || raw === null || raw === "") return;
  if (typeof raw !== "string") {
    throw new QuestionImportError("Kolom subject harus berupa teks.");
  }
  const normalized = raw.trim().toLocaleLowerCase("id-ID");
  if (
    normalized !== selectedSubject.id.toLocaleLowerCase("id-ID") &&
    normalized !== selectedSubject.name.toLocaleLowerCase("id-ID")
  ) {
    throw new QuestionImportError(
      `subject pada JSON ("${raw}") tidak sama dengan mapel yang dipilih ("${selectedSubject.name}"). Hapus kolom subject atau samakan nilainya.`,
    );
  }
}

function normalizeOne(raw, context) {
  const { type, subject, order, index } = context;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new QuestionImportError(
      `Soal ${index + 1} harus berupa objek JSON.`,
    );
  }

  normalizeSubject(raw.subject, subject);

  const rawType = raw.type;
  if (rawType !== undefined && rawType !== null && rawType !== "") {
    if (rawType !== type) {
      throw new QuestionImportError(
        `Soal ${index + 1}: type "${rawType}" tidak sama dengan jenis soal yang dipilih ("${type}").`,
      );
    }
  }

  const prompt = cleanText(
    raw.question,
    `Soal ${index + 1}: question`,
    MAX_PROMPT_LENGTH,
  );
  const points = cleanPoints(raw.points, type);
  const explanation =
    raw.explanation === undefined || raw.explanation === null
      ? ""
      : cleanText(
          raw.explanation,
          `Soal ${index + 1}: explanation`,
          MAX_EXPLANATION_LENGTH,
          false,
        );

  const question = {
    order,
    type,
    subjectId: subject.id,
    subjectName: subject.name,
    prompt,
    points,
  };
  const key = {
    type,
    explanation,
  };

  if (type === "multiple_choice") {
    const options = cleanStringArray(raw.options, `Soal ${index + 1}: options`, {
      min: 2,
      max: MAX_OPTIONS,
    });
    const correctIndex = letterToIndex(
      raw.answer,
      options.length,
      `Soal ${index + 1}: answer`,
    );
    question.options = options;
    key.correctIndex = correctIndex;
    return { question, key };
  }

  if (type === "multiple_choice_complex") {
    const options = cleanStringArray(raw.options, `Soal ${index + 1}: options`, {
      min: 2,
      max: MAX_OPTIONS,
    });
    if (!Array.isArray(raw.answers) || raw.answers.length < 1) {
      throw new QuestionImportError(
        `Soal ${index + 1}: answers harus berupa array huruf, misalnya ["A", "C"].`,
      );
    }
    const indices = [
      ...new Set(
        raw.answers.map((value) =>
          letterToIndex(value, options.length, `Soal ${index + 1}: answers`),
        ),
      ),
    ].sort((a, b) => a - b);
    if (indices.length < 1) {
      throw new QuestionImportError(
        `Soal ${index + 1}: answers harus berisi minimal satu pilihan.`,
      );
    }
    question.options = options;
    key.correctIndices = indices;
    return { question, key };
  }

  if (type === "matching") {
    const left = cleanStringArray(raw.left, `Soal ${index + 1}: left`, {
      min: 2,
      max: MAX_MATCH_ITEMS,
    });
    const right = cleanStringArray(raw.right, `Soal ${index + 1}: right`, {
      min: 2,
      max: MAX_MATCH_ITEMS,
    });
    if (
      !raw.answers ||
      typeof raw.answers !== "object" ||
      Array.isArray(raw.answers)
    ) {
      throw new QuestionImportError(
        `Soal ${index + 1}: answers harus berupa objek, misalnya {"Indonesia": "Jakarta"}.`,
      );
    }
    const answerEntries = Object.entries(raw.answers);
    if (answerEntries.length !== left.length) {
      throw new QuestionImportError(
        `Soal ${index + 1}: answers harus memasangkan seluruh ${left.length} item kiri.`,
      );
    }
    const leftIndex = new Map(
      left.map((item, position) => [item.toLocaleLowerCase("id-ID"), position]),
    );
    const rightIndex = new Map(
      right.map((item, position) => [item.toLocaleLowerCase("id-ID"), position]),
    );
    const matches = {};
    const usedRight = new Set();

    for (const [rawLeft, rawRight] of answerEntries) {
      const leftKey = cleanText(
        rawLeft,
        `Soal ${index + 1}: kunci answers`,
        500,
      ).toLocaleLowerCase("id-ID");
      const rightValue = cleanText(
        rawRight,
        `Soal ${index + 1}: nilai answers`,
        500,
      ).toLocaleLowerCase("id-ID");
      const leftPosition = leftIndex.get(leftKey);
      const rightPosition = rightIndex.get(rightValue);
      if (leftPosition === undefined) {
        throw new QuestionImportError(
          `Soal ${index + 1}: "${rawLeft}" tidak ada di array left.`,
        );
      }
      if (rightPosition === undefined) {
        throw new QuestionImportError(
          `Soal ${index + 1}: "${rawRight}" tidak ada di array right.`,
        );
      }
      if (usedRight.has(rightPosition)) {
        throw new QuestionImportError(
          `Soal ${index + 1}: "${rawRight}" dipakai lebih dari satu kali.`,
        );
      }
      usedRight.add(rightPosition);
      matches[String(leftPosition)] = String(rightPosition);
    }

    if (Object.keys(matches).length !== left.length) {
      throw new QuestionImportError(
        `Soal ${index + 1}: setiap item kiri harus memiliki pasangan.`,
      );
    }

    question.left = left;
    question.right = right;
    key.matches = matches;
    return { question, key };
  }

  if (type === "true_false") {
    key.correctBoolean = cleanBoolean(raw.answer);
    return { question, key };
  }

  if (type === "short_answer") {
    const reference = cleanText(
      raw.answer,
      `Soal ${index + 1}: answer`,
      MAX_ANSWER_LENGTH,
    );
    let accepted = [];
    if (raw.accepted !== undefined) {
      accepted = cleanStringArray(
        raw.accepted,
        `Soal ${index + 1}: accepted`,
        {
          min: 0,
          max: 10,
          maxLength: MAX_ANSWER_LENGTH,
        },
      );
    }
    key.reference = reference;
    key.accepted = [...new Set([reference, ...accepted])];
    return { question, key };
  }

  if (type === "essay") {
    const reference = cleanText(
      raw.reference ?? raw.answer,
      `Soal ${index + 1}: reference`,
      MAX_ANSWER_LENGTH,
    );
    let rubric = [];
    if (raw.rubric !== undefined) {
      if (typeof raw.rubric === "string") {
        rubric = [
          cleanText(
            raw.rubric,
            `Soal ${index + 1}: rubric`,
            MAX_ANSWER_LENGTH,
          ),
        ];
      } else {
        rubric = cleanStringArray(raw.rubric, `Soal ${index + 1}: rubric`, {
          min: 1,
          max: MAX_RUBRIC_ITEMS,
          maxLength: MAX_EXPLANATION_LENGTH,
          unique: false,
        });
      }
    }
    if (!reference && rubric.length === 0) {
      throw new QuestionImportError(
        `Soal ${index + 1}: essay memerlukan reference atau rubric.`,
      );
    }
    key.reference = reference;
    key.rubric = rubric;
    return { question, key };
  }

  throw new QuestionImportError(
    `Soal ${index + 1}: jenis soal tidak didukung.`,
  );
}

export function parseImportText(text) {
  if (typeof text !== "string" || !text.trim()) {
    throw new QuestionImportError("Tempelkan array JSON soal terlebih dahulu.");
  }
  let raw = text
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new QuestionImportError(
      "JSON tidak valid. Periksa tanda kutip, koma, dan kurung siku.",
      [String(error?.message || "JSON tidak dapat dibaca.")],
    );
  }
  if (!Array.isArray(parsed)) {
    throw new QuestionImportError(
      "Format harus berupa array JSON, dimulai dengan [ dan diakhiri ].",
    );
  }
  return parsed;
}

/**
 * Mengubah teks JSON menjadi dokumen soal publik + kunci rahasia.
 * @param {{
 *   type: string,
 *   subject: { id: string, name: string },
 *   text: string,
 *   count: number,
 *   startOrder?: number,
 *   existingQuestionCount?: number
 * }} input
 * @returns {{ questions: object[], keys: object[] }}
 */
export function parseQuestionImport(input) {
  const { type, subject, text, count } = input;
  if (!isQuestionType(type)) {
    throw new QuestionImportError("Jenis soal tidak dikenal.");
  }
  if (!subject || !subject.id || !subject.name) {
    throw new QuestionImportError("Pilih mata pelajaran terlebih dahulu.");
  }

  const numericCount = Number(count);
  if (
    !Number.isInteger(numericCount) ||
    numericCount < 1 ||
    numericCount > MAX_IMPORT_QUESTIONS
  ) {
    throw new QuestionImportError(
      `Jumlah soal harus bilangan bulat 1–${MAX_IMPORT_QUESTIONS}.`,
    );
  }

  const existing = Number(input.existingQuestionCount) || 0;
  if (
    existing + numericCount > MAX_EXAM_QUESTIONS
  ) {
    throw new QuestionImportError(
      `Satu ujian maksimal ${MAX_EXAM_QUESTIONS} soal. Saat ini sudah ada ${existing} soal; sisa kapasitas ${Math.max(0, MAX_EXAM_QUESTIONS - existing)} soal.`,
    );
  }

  const parsed = parseImportText(text);
  if (parsed.length !== numericCount) {
    throw new QuestionImportError(
      `Jumlah soal pada form (${numericCount}) tidak sama dengan panjang array JSON (${parsed.length}).`,
    );
  }

  const startOrder = Number(input.startOrder) || existing + 1;
  const questions = [];
  const keys = [];
  const details = [];

  parsed.forEach((raw, index) => {
    try {
      const result = normalizeOne(raw, {
        type,
        subject,
        order: startOrder + index,
        index,
      });
      questions.push(result.question);
      keys.push(result.key);
    } catch (error) {
      if (error instanceof QuestionImportError) {
        details.push(error.message);
      } else {
        details.push(`Soal ${index + 1}: ${String(error?.message || error)}`);
      }
    }
  });

  if (details.length > 0) {
    throw new QuestionImportError(
      `Ada ${details.length} soal yang belum valid. Perbaiki JSON lalu coba lagi.`,
      details,
    );
  }

  return { questions, keys };
}
