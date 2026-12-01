import { useEffect, useState } from "react";
import type { PublicQuestion } from "../types";
import { Modal } from "./Modal";
import { RichText } from "./RichText";

function optionLetter(index: number) {
  return String.fromCharCode(65 + index);
}

export function AnswerEditor({
  question,
  value,
  onChange,
  disabled = false,
}: {
  question: PublicQuestion;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
}) {
  const name = `q-${question.id}`;

  if (question.type === "multiple_choice") {
    const selected = value === undefined || value === null ? "" : String(value);
    return (
      <fieldset className="answer-options" disabled={disabled}>
        <legend className="sr-only">Pilih satu jawaban</legend>
        {(question.options || []).map((option, index) => (
          <label className="option-row" key={`${name}-${index}`}>
            <input
              type="radio"
              name={name}
              value={String(index)}
              checked={selected === String(index)}
              onChange={() => onChange(String(index))}
              disabled={disabled}
            />
            <span className="option-letter">{optionLetter(index)}</span>
            <RichText text={option} inline />
          </label>
        ))}
      </fieldset>
    );
  }

  if (question.type === "multiple_choice_complex") {
    const selected = new Set(
      (Array.isArray(value) ? value : []).map((item) => Number(item)),
    );
    return (
      <fieldset className="answer-options" disabled={disabled}>
        <legend className="sr-only">Pilih satu atau lebih jawaban</legend>
        {(question.options || []).map((option, index) => (
          <label className="option-row" key={`${name}-${index}`}>
            <input
              type="checkbox"
              checked={selected.has(index)}
              onChange={(event) => {
                const next = new Set(selected);
                if (event.target.checked) next.add(index);
                else next.delete(index);
                onChange([...next].sort((a, b) => a - b));
              }}
              disabled={disabled}
            />
            <span className="option-letter">{optionLetter(index)}</span>
            <RichText text={option} inline />
          </label>
        ))}
      </fieldset>
    );
  }

  if (question.type === "matching") {
    const matching =
      value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, string>)
        : {};
    return (
      <div className="matching-list">
        {(question.left || []).map((left, leftIndex) => (
          <label className="matching-row" key={`${name}-${leftIndex}`}>
            <span className="matching-left">
              <span className="matching-number">{leftIndex + 1}.</span>{" "}
              <RichText text={left} inline />
            </span>
            <span className="matching-arrow" aria-hidden="true">
              →
            </span>
            <select
              value={matching[String(leftIndex)] || ""}
              onChange={(event) => {
                const next = { ...matching };
                if (event.target.value) {
                  next[String(leftIndex)] = event.target.value;
                } else {
                  delete next[String(leftIndex)];
                }
                onChange(next);
              }}
              disabled={disabled}
              aria-label={`Pasangan untuk ${left}`}
            >
              <option value="">— pilih pasangan —</option>
              {(question.right || []).map((right, rightIndex) => (
                <option key={`${name}-${rightIndex}`} value={String(rightIndex)}>
                  {optionLetter(rightIndex)}. {right}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    );
  }

  if (question.type === "true_false") {
    return (
      <fieldset className="answer-options answer-options-inline" disabled={disabled}>
        <legend className="sr-only">Pilih Benar atau Salah</legend>
        <label className="option-row">
          <input
            type="radio"
            name={name}
            checked={value === true}
            onChange={() => onChange(true)}
            disabled={disabled}
          />
          <span>Benar</span>
        </label>
        <label className="option-row">
          <input
            type="radio"
            name={name}
            checked={value === false}
            onChange={() => onChange(false)}
            disabled={disabled}
          />
          <span>Salah</span>
        </label>
      </fieldset>
    );
  }

  if (question.type === "short_answer") {
    return (
      <label className="field">
        <span>Jawaban isian</span>
        <input
          type="text"
          dir="auto"
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          maxLength={500}
          placeholder="Tulis jawaban singkat"
          disabled={disabled}
        />
      </label>
    );
  }

  return (
    <EssayAnswer
      value={typeof value === "string" ? value : ""}
      onChange={onChange}
      disabled={disabled}
    />
  );
}

function EssayAnswer({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: unknown) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (!open) setDraft(value);
  }, [value, open]);

  return (
    <div className="essay-answer">
      {value ? <p className="answer-preview">{value}</p> : null}
      <button
        type="button"
        className="button button-small"
        onClick={() => setOpen(true)}
        disabled={disabled}
      >
        {value ? "Ubah jawaban" : "Tulis jawaban"}
      </button>

      <Modal
        open={open}
        title="Jawaban uraian"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="button"
              onClick={() => setOpen(false)}
            >
              Batal
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                onChange(draft);
                setOpen(false);
              }}
            >
              Simpan
            </button>
          </>
        }
      >
        <textarea
          className="essay-modal-input"
          rows={16}
          dir="auto"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={4000}
          placeholder="Tulis jawaban lengkap"
        />
        <p className="field-hint">{draft.length}/4000 karakter</p>
      </Modal>
    </div>
  );
}
