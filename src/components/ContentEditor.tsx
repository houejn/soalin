import { useEffect, useState } from "react";
import type { ContentBlock, ContentBlockType } from "../types";
import {
  blockTypeLabel,
  newBlock,
  parseTableText,
  tableToText,
  youtubeId,
} from "../lib/content";

function TableFields({
  block,
  onChange,
}: {
  block: ContentBlock;
  onChange: (block: ContentBlock) => void;
}) {
  const [text, setText] = useState(() => tableToText(block));

  return (
    <label className="field">
      <span>Tabel (baris pertama = header, pisahkan kolom dengan |)</span>
      <textarea
        rows={5}
        value={text}
        onFocus={() => document.body.classList.add("editor-focus")}
        onBlur={() => document.body.classList.remove("editor-focus")}
        onChange={(event) => {
          const nextText = event.target.value;
          setText(nextText);
          onChange({ ...block, ...parseTableText(nextText) });
        }}
        placeholder={"Nama | Nilai\nAni | 90\nBudi | 85"}
      />
    </label>
  );
}

export function ContentEditor({
  blocks,
  onChange,
}: {
  blocks: ContentBlock[];
  onChange: (blocks: ContentBlock[]) => void;
}) {
  const [fileError, setFileError] = useState("");

  useEffect(() => {
    return () => document.body.classList.remove("editor-focus");
  }, []);

  function update(index: number, block: ContentBlock) {
    const next = [...blocks];
    next[index] = block;
    onChange(next);
  }

  function remove(index: number) {
    onChange(blocks.filter((_, itemIndex) => itemIndex !== index));
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  function add(type: ContentBlockType) {
    onChange([...blocks, newBlock(type)]);
  }

  function handleImage(index: number, file?: File) {
    setFileError("");
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFileError("Berkas harus berupa gambar.");
      return;
    }
    if (file.size > 180 * 1024) {
      setFileError("Gambar lokal maksimal 180 KB. Gunakan URL untuk gambar besar.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || "");
      update(index, { ...blocks[index], src });
    };
    reader.readAsDataURL(file);
  }

  return (
    <div
      className="content-editor"
      onFocus={(event) => {
        if ((event.target as HTMLElement).tagName === "TEXTAREA") {
          document.body.classList.add("editor-focus");
        }
      }}
      onBlur={(event) => {
        const container = event.currentTarget;
        window.setTimeout(() => {
          if (!container.contains(document.activeElement)) {
            document.body.classList.remove("editor-focus");
          }
        }, 0);
      }}
    >
      {blocks.map((block, index) => (
        <section className="block-editor" key={block.id}>
          <div className="block-editor-head">
            <strong>{blockTypeLabel(block.type)}</strong>
            <div className="block-editor-actions">
              <button
                type="button"
                className="button button-quiet button-small"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                aria-label="Naikkan blok"
              >
                ↑
              </button>
              <button
                type="button"
                className="button button-quiet button-small"
                onClick={() => move(index, 1)}
                disabled={index === blocks.length - 1}
                aria-label="Turunkan blok"
              >
                ↓
              </button>
              <button
                type="button"
                className="button button-quiet button-small danger-link"
                onClick={() => remove(index)}
              >
                Hapus
              </button>
            </div>
          </div>

          {block.type === "heading" ? (
            <div className="form-grid">
              <label className="field">
                <span>Teks judul</span>
                <input
                  value={block.text || ""}
                  onChange={(event) =>
                    update(index, { ...block, text: event.target.value })
                  }
                  placeholder="Bab 1 — Pengantar"
                />
              </label>
              <label className="field">
                <span>Ukuran</span>
                <select
                  value={block.level || 2}
                  onChange={(event) =>
                    update(index, {
                      ...block,
                      level: Number(event.target.value) === 3 ? 3 : 2,
                    })
                  }
                >
                  <option value={2}>Judul bagian</option>
                  <option value={3}>Subjudul</option>
                </select>
              </label>
            </div>
          ) : null}

          {block.type === "text" ? (
            <label className="field">
              <span>
                Teks, LaTeX <code>$...$</code> / <code>$$...$$</code>, dan
                Arab
              </span>
              <textarea
                rows={5}
                value={block.text || ""}
                onFocus={() => document.body.classList.add("editor-focus")}
                onBlur={() => document.body.classList.remove("editor-focus")}
                onChange={(event) =>
                  update(index, { ...block, text: event.target.value })
                }
                placeholder={"Contoh: $x^2 + y^2 = r^2$\nAtau teks Arab: مرحبًا"}
              />
            </label>
          ) : null}

          {block.type === "image" ? (
            <>
              <label className="field">
                <span>URL gambar</span>
                <input
                  value={block.src?.startsWith("data:") ? "" : block.src || ""}
                  onChange={(event) =>
                    update(index, { ...block, src: event.target.value })
                  }
                  placeholder="https://…"
                />
              </label>
              <div className="inline-form">
                <label className="field">
                  <span>Atau unggah gambar kecil (&lt; 180 KB)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => handleImage(index, event.target.files?.[0])}
                  />
                </label>
              </div>
              {block.src ? (
                <img className="editor-image-preview" src={block.src} alt="" />
              ) : null}
              <div className="form-grid">
                <label className="field">
                  <span>Alt / deskripsi</span>
                  <input
                    value={block.alt || ""}
                    onChange={(event) =>
                      update(index, { ...block, alt: event.target.value })
                    }
                  />
                </label>
                <label className="field">
                  <span>Caption</span>
                  <input
                    value={block.caption || ""}
                    onChange={(event) =>
                      update(index, { ...block, caption: event.target.value })
                    }
                  />
                </label>
              </div>
            </>
          ) : null}

          {block.type === "table" ? (
            <>
              <TableFields
                key={block.id}
                block={block}
                onChange={(next) => update(index, next)}
              />
              <label className="field">
                <span>Caption tabel (opsional)</span>
                <input
                  value={block.caption || ""}
                  onChange={(event) =>
                    update(index, { ...block, caption: event.target.value })
                  }
                />
              </label>
            </>
          ) : null}

          {block.type === "youtube" ? (
            <>
              <label className="field">
                <span>URL YouTube</span>
                <input
                  value={block.url || ""}
                  onChange={(event) =>
                    update(index, { ...block, url: event.target.value })
                  }
                  placeholder="https://www.youtube.com/watch?v=…"
                />
                <span className="field-hint">
                  {youtubeId(block.url || "")
                    ? `ID video: ${youtubeId(block.url || "")}`
                    : "YouTube card akan tampil jika URL valid."}
                </span>
              </label>
              <label className="field">
                <span>Judul video (opsional)</span>
                <input
                  value={block.title || ""}
                  onChange={(event) =>
                    update(index, { ...block, title: event.target.value })
                  }
                />
              </label>
            </>
          ) : null}

          {block.type === "pdf" ? (
            <>
              <label className="field">
                <span>URL PDF</span>
                <input
                  value={block.url || ""}
                  onChange={(event) =>
                    update(index, { ...block, url: event.target.value })
                  }
                  placeholder="https://…/dokumen.pdf"
                />
              </label>
              <label className="field">
                <span>Judul dokumen</span>
                <input
                  value={block.title || ""}
                  onChange={(event) =>
                    update(index, { ...block, title: event.target.value })
                  }
                />
              </label>
            </>
          ) : null}
        </section>
      ))}

      {fileError ? <p className="form-error">{fileError}</p> : null}

      <div className="block-add">
        <span className="small muted">Tambah blok:</span>
        {(
          [
            "heading",
            "text",
            "image",
            "table",
            "youtube",
            "pdf",
          ] as ContentBlockType[]
        ).map((type) => (
          <button
            type="button"
            className="button button-small"
            key={type}
            onClick={() => add(type)}
          >
            + {blockTypeLabel(type)}
          </button>
        ))}
      </div>
    </div>
  );
}
