import { useEffect, useMemo, useState } from "react";
import {
  makeSamples,
  parseQuestionImport,
  QuestionImportError,
} from "../../shared/question-format.js";
import {
  MAX_EXAM_QUESTIONS,
  MAX_IMPORT_QUESTIONS,
  QUESTION_TYPES,
} from "../../shared/question-types.js";
import { addQuestionsToExam } from "../lib/db";
import { friendlyError } from "../lib/errors";
import type {
  Exam,
  PublicQuestion,
  QuestionKey,
  QuestionType,
  UserProfile,
} from "../types";
import { Notice } from "./Feedback";
import { FormatGuide } from "./FormatGuide";

function detectArrayLength(text: string): number | null {
  try {
    const parsed = JSON.parse(
      text
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim(),
    );
    return Array.isArray(parsed) ? parsed.length : null;
  } catch {
    return null;
  }
}

export function QuestionImportForm({
  exam,
  profile,
  onAdded,
  compact = false,
}: {
  exam: Exam;
  profile: UserProfile;
  onAdded: (count: number) => void | Promise<void>;
  compact?: boolean;
}) {
  const [subjectId, setSubjectId] = useState(exam.subjects[0]?.id || "");
  const [type, setType] = useState<QuestionType>("multiple_choice");
  const [count, setCount] = useState("1");
  const [text, setText] = useState("");
  const countNumber = count.trim() === "" ? 0 : Number(count);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [details, setDetails] = useState<string[]>([]);
  const [success, setSuccess] = useState("");
  const [preview, setPreview] = useState<{
    questions: Array<{ prompt: string; points: number }>;
    keys: unknown[];
  } | null>(null);

  const remaining = Math.max(0, MAX_EXAM_QUESTIONS - exam.questionCount);
  const subject = exam.subjects.find((item) => item.id === subjectId);
  const subjectNames = useMemo(
    () => new Set(exam.subjects.map((item) => item.name.toLowerCase())),
    [exam.subjects],
  );

  useEffect(() => {
    if (!exam.subjects.some((item) => item.id === subjectId)) {
      setSubjectId(exam.subjects[0]?.id || "");
    }
  }, [exam.subjects, subjectId]);

  useEffect(() => {
    setPreview(null);
    setError("");
    setDetails([]);
    setSuccess("");
  }, [exam.id]);

  function resetMessages() {
    setError("");
    setDetails([]);
    setSuccess("");
    setPreview(null);
  }

  function handleTextChange(value: string) {
    setText(value);
    resetMessages();
    const length = detectArrayLength(value);
    if (length !== null && length > 0) {
      setCount(String(length));
    }
  }

  function handleTypeChange(value: QuestionType) {
    setType(value);
    resetMessages();
  }

  function fillSample() {
    setText(JSON.stringify(makeSamples(type, countNumber || 1), null, 2));
    resetMessages();
  }

  function ensureSubject() {
    if (!subject) {
      throw new Error("Pilih mapel terlebih dahulu.");
    }
    if (!subjectNames.has(subject.name.toLowerCase())) {
      throw new Error("Mapel tidak ditemukan pada ujian ini.");
    }
    return subject;
  }

  function parseNow() {
    return parseQuestionImport({
      type,
      subject: ensureSubject(),
      text,
      count: countNumber,
      startOrder: exam.nextOrder || exam.questionCount + 1,
      existingQuestionCount: exam.questionCount,
    });
  }

  function handleValidate() {
    resetMessages();
    try {
      const parsed = parseNow();
      setPreview({
        questions: parsed.questions as Array<{
          prompt: string;
          points: number;
        }>,
        keys: parsed.keys,
      });
      setSuccess(
        `${parsed.questions.length} soal valid dan siap disimpan.`,
      );
    } catch (parseError) {
      if (parseError instanceof QuestionImportError) {
        setError(parseError.message);
        setDetails(parseError.details || []);
      } else {
        setError(friendlyError(parseError));
      }
    }
  }

  async function handleSave() {
    resetMessages();
    setBusy(true);
    try {
      const parsed = parseNow();
      await addQuestionsToExam(
        exam.id,
        profile.uid,
        parsed.questions as Array<Omit<PublicQuestion, "id">>,
        parsed.keys as Array<Omit<QuestionKey, "type"> & { type?: string }>,
      );
      setSuccess(
        `${parsed.questions.length} soal berhasil ditambahkan ke ${subject?.name}.`,
      );
      setText("");
      setCount("1");
      setPreview(null);
      await onAdded(parsed.questions.length);
    } catch (saveError) {
      if (saveError instanceof QuestionImportError) {
        setError(saveError.message);
        setDetails(saveError.details || []);
      } else {
        setError(friendlyError(saveError));
      }
    } finally {
      setBusy(false);
    }
  }

  if (exam.subjects.length === 0) {
    return (
      <Notice kind="warning" title="Tambahkan mapel dulu">
        Ujian ini belum memiliki mapel. Tambahkan setidaknya satu mapel di
        halaman kelola sebelum memasukkan soal.
      </Notice>
    );
  }

  return (
    <div className={compact ? "import-form import-form-compact" : "import-form"}>
      <div className="form-grid form-grid-3">
        <label className="field">
          <span>Bagian / mapel</span>
          <select
            value={subjectId}
            onChange={(event) => {
              setSubjectId(event.target.value);
              resetMessages();
            }}
            disabled={busy}
          >
            {exam.subjects.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.questionCount} soal)
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Jenis soal</span>
          <select
            value={type}
            onChange={(event) =>
              handleTypeChange(event.target.value as QuestionType)
            }
            disabled={busy}
          >
            {QUESTION_TYPES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Jumlah soal</span>
          <input
            type="number"
            min={1}
            max={MAX_IMPORT_QUESTIONS}
            value={count}
            onChange={(event) => {
              setCount(event.target.value);
              resetMessages();
            }}
            disabled={busy}
          />
        </label>
      </div>

      <div className="form-actions form-actions-between">
        <button
          type="button"
          className="button button-small"
          onClick={fillSample}
          disabled={busy}
        >
          Isi contoh {countNumber || 1} soal
        </button>
        <span className="muted small">
          Kapasitas: {exam.questionCount}/{MAX_EXAM_QUESTIONS} soal. Sisa{" "}
          {remaining}.
        </span>
      </div>

      <Notice kind="info">
        Teks soal dan pilihan mendukung LaTeX <code>$...$</code> /{" "}
        <code>$$...$$</code> serta teks Arab dengan arah otomatis.
      </Notice>

      <label className="field">
        <span>Array JSON soal</span>
        <textarea
          className="json-input"
          rows={compact ? 9 : 14}
          spellCheck={false}
          value={text}
          onChange={(event) => handleTextChange(event.target.value)}
          placeholder={`[\n  {\n    "question": "…",\n    "options": ["…"],\n    "answer": "A"\n  }\n]`}
          disabled={busy || remaining === 0}
        />
      </label>

      {error ? (
        <Notice kind="error" title="Belum bisa disimpan">
          <p>{error}</p>
          {details.length > 0 ? (
            <ul className="error-details">
              {details.slice(0, 12).map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          ) : null}
        </Notice>
      ) : null}

      {success ? <Notice kind="success">{success}</Notice> : null}

      {preview ? (
        <div className="preview-box">
          <h3>Pratinjau</h3>
          <table className="table table-compact">
            <thead>
              <tr>
                <th>No.</th>
                <th>Soal</th>
                <th>Poin</th>
              </tr>
            </thead>
            <tbody>
              {preview.questions.map((item, index) => (
                <tr key={`${item.prompt}-${index}`}>
                  <td>{index + 1}</td>
                  <td>{item.prompt}</td>
                  <td>{item.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">
            Total poin pada batch ini:{" "}
            {preview.questions.reduce((sum, item) => sum + item.points, 0)}.
          </p>
        </div>
      ) : null}

      <div className="form-actions">
        <button
          type="button"
          className="button"
          onClick={handleValidate}
          disabled={busy || !text.trim() || remaining === 0}
        >
          Validasi JSON
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={handleSave}
          disabled={busy || !text.trim() || remaining === 0}
        >
          {busy ? "Menyimpan…" : "Simpan soal"}
        </button>
      </div>

      {remaining === 0 ? (
        <Notice kind="warning">
          Ujian sudah mencapai batas {MAX_EXAM_QUESTIONS} soal.
        </Notice>
      ) : null}

      <FormatGuide type={type} />
    </div>
  );
}
