import { Link } from "react-router-dom";
import { getSampleQuestion } from "../../shared/question-format.js";
import {
  getTypeLabel,
  MAX_EXAM_QUESTIONS,
  MAX_IMPORT_QUESTIONS,
} from "../../shared/question-types.js";
import type { QuestionType } from "../types";

export const FORMAT_RULES: Record<QuestionType, string[]> = {
  multiple_choice: [
    "question: teks soal.",
    "options: array 2–10 pilihan yang unik.",
    "answer: satu huruf pilihan, misalnya \"A\" atau \"B\".",
    "points: bilangan bulat 1–20 (opsional, default 1).",
    "explanation: pembahasan yang tampil setelah dinilai (opsional).",
  ],
  multiple_choice_complex: [
    "question: teks soal.",
    "options: array 2–10 pilihan yang unik.",
    "answers: array huruf jawaban benar, misalnya [\"A\", \"C\"].",
    "points: bilangan bulat 1–20 (opsional, default 2).",
    "Skor dapat sebagian; memilih opsi salah mengurangi nilai.",
  ],
  matching: [
    "left: array item kiri yang unik.",
    "right: array item kanan yang unik; boleh berisi pengecoh.",
    "answers: objek yang memasangkan setiap item kiri ke item kanan.",
    "Setiap item kanan hanya boleh dipakai sekali.",
    "points: default 2; skor sebanding dengan pasangan benar.",
  ],
  true_false: [
    "question: pernyataan yang dinilai.",
    "answer: boolean true (Benar) atau false (Salah).",
    "points: default 1.",
    "Gunakan explanation untuk menjelaskan alasan.",
  ],
  short_answer: [
    "question: pertanyaan isian.",
    "answer: jawaban acuan utama.",
    "accepted: variasi jawaban yang juga diterima (opsional).",
    "points: default 2.",
    "Isian dinilai AI berdasarkan makna, bukan pencocokan huruf semata.",
  ],
  essay: [
    "question: pertanyaan uraian.",
    "reference: jawaban ideal atau poin-poin acuan.",
    "rubric: array kriteria penilaian (opsional tetapi disarankan).",
    "points: default 5.",
    "AI menilai berdasarkan reference dan rubric, bukan panjang jawaban.",
  ],
};

export function FormatGuide({ type }: { type: QuestionType }) {
  const sample = getSampleQuestion(type);
  return (
    <details className="format-guide">
      <summary>Petunjuk format JSON — {getTypeLabel(type)}</summary>
      <div className="format-guide-body">
        <p>
          Tempelkan <strong>array JSON</strong> (dimulai dengan{" "}
          <code>[</code> dan diakhiri <code>]</code>). Jumlah soal pada form
          harus sama dengan panjang array. Jangan menaruh kunci jawaban di
          dalam teks <code>question</code>.
        </p>
        <ul>
          {FORMAT_RULES[type].map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
          <li>
            Maksimal {MAX_IMPORT_QUESTIONS} soal per sekali simpan dan{" "}
            {MAX_EXAM_QUESTIONS} soal per paket.
          </li>
          <li>
            Kolom <code>type</code> boleh dihilangkan. Tambahkan{" "}
            <code>group</code> opsional untuk mengelompokkan soal.
          </li>
          <li>
            LaTeX didukung di teks soal, pilihan, jawaban acuan, rubrik, dan
            pembahasan: <code>$x^2$</code> atau <code>$$...$$</code>.
          </li>
          <li>
            Teks Arab dan bahasa RTL lain tampil dengan arah otomatis; tidak
            perlu membalik urutan teks.
          </li>
        </ul>
        <p className="format-label">Contoh satu soal:</p>
        <pre className="json-example">{JSON.stringify([sample], null, 2)}</pre>
        <p className="small">
          <Link to="/format-soal">Buka semua format JSON</Link>
        </p>
      </div>
    </details>
  );
}
