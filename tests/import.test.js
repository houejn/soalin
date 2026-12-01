import { describe, expect, it } from "vitest";
import {
  getSampleQuestion,
  parseQuestionImport,
  QuestionImportError,
} from "../shared/question-format.js";
import {
  answerToText,
  gradeObjective,
  isBlankAnswer,
  normalizeAnswer,
  statusForScore,
} from "../shared/grading.js";
import { parseAIJson } from "../server/deepseek.js";

const subject = { id: "s1", name: "Matematika" };

function parse(type, raw, count = 1) {
  return parseQuestionImport({
    type,
    subject,
    text: JSON.stringify(Array.isArray(raw) ? raw : [raw]),
    count,
    startOrder: 1,
    existingQuestionCount: 0,
  });
}

describe("format soal", () => {
  it("mem-parsing pilihan ganda dan menyimpan kunci huruf sebagai indeks", () => {
    const { questions, keys } = parse(
      "multiple_choice",
      getSampleQuestion("multiple_choice"),
    );
    expect(questions[0].options).toHaveLength(4);
    expect(keys[0].correctIndex).toBe(1);
    expect(questions[0].order).toBe(1);
  });

  it("mem-parsing pilihan ganda kompleks", () => {
    const { keys } = parse(
      "multiple_choice_complex",
      getSampleQuestion("multiple_choice_complex"),
    );
    expect(keys[0].correctIndices).toEqual([0, 2, 4]);
  });

  it("mem-parsing menjodohkan menjadi indeks kiri dan kanan", () => {
    const { questions, keys } = parse(
      "matching",
      getSampleQuestion("matching"),
    );
    expect(questions[0].left).toEqual(["Indonesia", "Jepang", "Prancis"]);
    expect(keys[0].matches).toEqual({ "0": "1", "1": "0", "2": "2" });
  });

  it("mem-parsing benar/salah dan isian", () => {
    const tf = parse("true_false", getSampleQuestion("true_false"));
    expect(tf.keys[0].correctBoolean).toBe(true);
    const short = parse("short_answer", getSampleQuestion("short_answer"));
    expect(short.keys[0].reference).toBe("Bandung");
    expect(short.keys[0].accepted).toContain("Kota Bandung");
  });

  it("mem-parsing uraian dengan rubrik", () => {
    const { questions, keys } = parse("essay", getSampleQuestion("essay"));
    expect(questions[0].points).toBe(5);
    expect(keys[0].rubric.length).toBe(2);
  });

  it("menolak jumlah soal yang tidak cocok", () => {
    expect(() =>
      parseQuestionImport({
        type: "multiple_choice",
        subject,
        text: JSON.stringify([getSampleQuestion("multiple_choice")]),
        count: 2,
      }),
    ).toThrow(QuestionImportError);
  });

  it("menolak jawaban yang menunjuk opsi tidak ada", () => {
    try {
      parse("multiple_choice", {
        question: "Pilih?",
        options: ["A", "B"],
        answer: "D",
      });
      throw new Error("seharusnya gagal");
    } catch (error) {
      expect(error).toBeInstanceOf(QuestionImportError);
      expect(error.details.join(" ")).toMatch(/tidak ada/);
    }
  });

  it("menolak mapel yang tidak sesuai subject pada JSON", () => {
    try {
      parse("multiple_choice", {
        ...getSampleQuestion("multiple_choice"),
        subject: "IPA",
      });
      throw new Error("seharusnya gagal");
    } catch (error) {
      expect(error).toBeInstanceOf(QuestionImportError);
      expect(error.details.join(" ")).toMatch(/tidak sama/);
    }
  });

  it("membatasi satu ujian maksimal 120 soal", () => {
    expect(() =>
      parseQuestionImport({
        type: "multiple_choice",
        subject,
        text: JSON.stringify([getSampleQuestion("multiple_choice")]),
        count: 1,
        existingQuestionCount: 120,
      }),
    ).toThrow(/maksimal 120/);
  });
});

describe("penilaian objektif", () => {
  const mc = parse("multiple_choice", getSampleQuestion("multiple_choice"));
  const pgk = parse(
    "multiple_choice_complex",
    getSampleQuestion("multiple_choice_complex"),
  );
  const match = parse("matching", getSampleQuestion("matching"));
  const tf = parse("true_false", getSampleQuestion("true_false"));

  it("menilai pilihan ganda benar dan salah", () => {
    expect(gradeObjective(mc.questions[0], mc.keys[0], "1").score).toBe(1);
    expect(gradeObjective(mc.questions[0], mc.keys[0], "0").score).toBe(0);
  });

  it("menilai PGK dengan skor sebagian", () => {
    const full = gradeObjective(pgk.questions[0], pgk.keys[0], [0, 2, 4]);
    expect(full.score).toBe(3);
    expect(full.status).toBe("correct");
    const partial = gradeObjective(pgk.questions[0], pgk.keys[0], [0, 2]);
    expect(partial.score).toBe(2);
    expect(partial.status).toBe("partial");
    const wrong = gradeObjective(pgk.questions[0], pgk.keys[0], [0, 4, 1]);
    expect(wrong.score).toBeLessThan(3);
  });

  it("menilai menjodohkan dan benar/salah", () => {
    expect(
      gradeObjective(match.questions[0], match.keys[0], {
        "0": "1",
        "1": "0",
        "2": "2",
      }).score,
    ).toBe(3);
    expect(gradeObjective(tf.questions[0], tf.keys[0], true).score).toBe(1);
    expect(gradeObjective(tf.questions[0], tf.keys[0], false).score).toBe(0);
  });

  it("menganggap jawaban kosong dan menampilkan teks jawaban", () => {
    expect(isBlankAnswer(mc.questions[0], normalizeAnswer(mc.questions[0], ""))).toBe(
      true,
    );
    expect(answerToText(mc.questions[0], "1")).toContain("96");
    expect(statusForScore(0, 1, true)).toBe("blank");
    expect(statusForScore(1, 1)).toBe("correct");
  });
});

describe("parser respons AI", () => {
  it("menerima JSON dengan pagar markdown", () => {
    expect(parseAIJson('```json\n{"results":[]}\n```')).toEqual({
      results: [],
    });
  });

  it("menerima teks pembuka sebelum JSON", () => {
    expect(parseAIJson('Hasil:\n{"results":[{"id":"a","score":1}]}')).toEqual({
      results: [{ id: "a", score: 1 }],
    });
  });

  it("menolak respons kosong", () => {
    expect(() => parseAIJson("")).toThrow(/kosong/);
  });
});
