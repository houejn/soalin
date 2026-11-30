export const QUESTION_TYPES = [
  {
    id: "multiple_choice",
    label: "Pilihan ganda",
    short: "PG",
    description:
      "Satu jawaban benar. Siswa memilih satu opsi. Kunci memakai huruf A, B, C, dan seterusnya.",
  },
  {
    id: "multiple_choice_complex",
    label: "Pilihan ganda kompleks",
    short: "PGK",
    description:
      "Lebih dari satu jawaban benar. Siswa memilih beberapa opsi. Skor dapat sebagian.",
  },
  {
    id: "matching",
    label: "Menjodohkan",
    short: "JODOH",
    description:
      "Siswa memasangkan setiap item kiri dengan satu item kanan. Opsi kanan boleh berisi pengecoh.",
  },
  {
    id: "true_false",
    label: "Benar / salah",
    short: "B/S",
    description:
      "Siswa memilih Benar atau Salah untuk satu pernyataan.",
  },
  {
    id: "short_answer",
    label: "Isian singkat",
    short: "ISIAN",
    description:
      "Siswa menulis jawaban pendek. Dinilai AI dengan bantuan jawaban acuan dan variasi jawaban yang diterima.",
  },
  {
    id: "essay",
    label: "Uraian",
    short: "URAIAN",
    description:
      "Siswa menulis jawaban panjang. Dinilai AI berdasarkan jawaban acuan dan rubrik.",
  },
];

export const TYPE_IDS = QUESTION_TYPES.map((type) => type.id);

export const MAX_IMPORT_QUESTIONS = 40;
export const MAX_EXAM_QUESTIONS = 120;
export const MAX_SUBJECTS = 8;

export function isQuestionType(value) {
  return TYPE_IDS.includes(value);
}

export function getQuestionType(value) {
  return QUESTION_TYPES.find((type) => type.id === value) || null;
}

export function getTypeLabel(value) {
  return getQuestionType(value)?.label || "Soal";
}

export function getTypeShort(value) {
  return getQuestionType(value)?.short || "SOAL";
}

export function isObjectiveType(value) {
  return [
    "multiple_choice",
    "multiple_choice_complex",
    "matching",
    "true_false",
  ].includes(value);
}

export function isSubjectiveType(value) {
  return value === "short_answer" || value === "essay";
}
