import { useState } from "react";
import { Link } from "react-router-dom";
import { getSampleQuestion } from "../../shared/question-format.js";
import {
  getTypeLabel,
  MAX_EXAM_QUESTIONS,
  MAX_IMPORT_QUESTIONS,
  QUESTION_TYPES,
} from "../../shared/question-types.js";
import { FORMAT_RULES } from "../components/FormatGuide";
import { PageHeading } from "../components/PageHeading";
import type { QuestionType } from "../types";

export function FormatPage() {
  const [copied, setCopied] = useState("");

  async function copy(type: string) {
    const sample = JSON.stringify([getSampleQuestion(type)], null, 2);
    try {
      await navigator.clipboard.writeText(sample);
      setCopied(type);
      window.setTimeout(() => setCopied(""), 1800);
    } catch {
      setCopied("");
    }
  }

  return (
    <div>
      <PageHeading
        title="Format JSON soal"
        subtitle="Tempelkan array JSON ke form tambah soal. Panjang array harus sama dengan jumlah soal."
        actions={
          <Link className="button" to="/">
            Kembali ke beranda
          </Link>
        }
      />

      <div className="panel">
        <div className="panel-heading">
          <h2>Aturan umum</h2>
          <span className="panel-hint">berlaku untuk semua jenis</span>
        </div>
        <div className="panel-body">
          <ul className="plain-list">
            <li>
              Gunakan array <code>[ ... ]</code>, bukan satu objek.
            </li>
            <li>
              Maksimal {MAX_IMPORT_QUESTIONS} soal per sekali simpan dan{" "}
              {MAX_EXAM_QUESTIONS} soal per paket.
            </li>
            <li>
              Poin 1–20 per soal. Jika dihilangkan, poin default mengikuti
              jenis soal.
            </li>
            <li>
              Kolom <code>type</code> boleh dihilangkan; form sudah menentukan
              jenis soal. Tambahkan <code>group</code> bila perlu.
            </li>
            <li>
              Jangan memakai komentar <code>//</code> atau koma di akhir array.
            </li>
          </ul>
          <p className="muted small">
            Petunjuk lengkap dan daftar kesalahan umum ada di{" "}
            <code>docs/FORMAT-SOAL.md</code> pada repositori.
          </p>
        </div>
      </div>

      <div className="format-page-layout">
        <aside className="side-card format-toc">
          <h2>Jenis soal</h2>
          <ul className="plain-links">
            {QUESTION_TYPES.map((type) => (
              <li key={type.id}>
                <a href={`#format-${type.id}`}>{type.label}</a>
              </li>
            ))}
          </ul>
        </aside>

        <div>
          {QUESTION_TYPES.map((type) => {
            const sample = getSampleQuestion(type.id);
            return (
              <section
                className="panel format-section"
                id={`format-${type.id}`}
                key={type.id}
              >
                <div className="panel-heading">
                  <h2>{getTypeLabel(type.id)}</h2>
                  <span className="panel-hint">{type.short}</span>
                </div>
                <div className="panel-body">
                  <p>{type.description}</p>
                  <h3>Field dan aturan</h3>
                  <ul className="plain-list">
                    {FORMAT_RULES[type.id as QuestionType].map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ul>
                  <div className="format-sample-head">
                    <h3>Contoh JSON</h3>
                    <button
                      type="button"
                      className="button button-small"
                      onClick={() => void copy(type.id)}
                    >
                      {copied === type.id ? "Tersalin" : "Salin contoh"}
                    </button>
                  </div>
                  <pre className="json-example">
                    {JSON.stringify([sample], null, 2)}
                  </pre>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
