import type { ContentBlock } from "../types";
import { tableRowCells, youtubeId } from "../lib/content";
import { RichText } from "./RichText";

function YouTubeBlock({ block }: { block: ContentBlock }) {
  const id = youtubeId(block.url || "");
  if (!id) {
    return <p className="muted small">URL YouTube belum valid.</p>;
  }
  return (
    <figure className="youtube-card">
      <div className="youtube-frame">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}`}
          title={block.title || "Video YouTube"}
          loading="lazy"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
      {block.title ? <figcaption>{block.title}</figcaption> : null}
    </figure>
  );
}

function PdfBlock({ block }: { block: ContentBlock }) {
  return (
    <div className="pdf-card">
      <span className="pdf-label">PDF</span>
      <div>
        <strong>{block.title || "Dokumen PDF"}</strong>
        {block.url ? (
          <p className="small">
            <a href={block.url} target="_blank" rel="noreferrer">
              Buka dokumen
            </a>
          </p>
        ) : (
          <p className="small muted">URL PDF belum diisi.</p>
        )}
      </div>
    </div>
  );
}

export function ContentBlocks({ blocks }: { blocks: ContentBlock[] }) {
  if (!blocks.length) {
    return <p className="muted">Belum ada konten.</p>;
  }
  return (
    <div className="content-blocks">
      {blocks.map((block) => {
        if (block.type === "heading") {
          return block.level === 3 ? (
            <h3 key={block.id}>
              <RichText text={block.text || ""} inline />
            </h3>
          ) : (
            <h2 key={block.id}>
              <RichText text={block.text || ""} inline />
            </h2>
          );
        }
        if (block.type === "text") {
          const raw = (block.text || "").trim();
          if (
            /^https?:\/\/\S+\.(png|jpe?g|gif|webp|avif|svg)(\?\S*)?$/i.test(raw)
          ) {
            return (
              <figure className="content-image" key={block.id}>
                <img src={raw} alt="" loading="lazy" />
              </figure>
            );
          }
          if (!/\s/.test(raw) && youtubeId(raw)) {
            return (
              <YouTubeBlock
                block={{ ...block, url: raw, title: block.caption || "" }}
                key={block.id}
              />
            );
          }
          return (
            <div className="content-text" key={block.id}>
              <RichText text={block.text || ""} />
            </div>
          );
        }
        if (block.type === "image") {
          return (
            <figure className="content-image" key={block.id}>
              {block.src ? (
                <img
                  src={block.src}
                  alt={block.alt || block.caption || "Gambar konten"}
                  loading="lazy"
                />
              ) : (
                <div className="media-placeholder">Gambar belum diisi</div>
              )}
              {block.caption ? <figcaption>{block.caption}</figcaption> : null}
            </figure>
          );
        }
        if (block.type === "table") {
          const headers = block.headers || [];
          const rows = block.rows || [];
          return (
            <figure className="content-table" key={block.id}>
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      {headers.map((header, index) => (
                        <th key={`${block.id}-h-${index}`}>
                          <RichText text={header} inline />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, rowIndex) => (
                      <tr key={`${block.id}-r-${rowIndex}`}>
                        {tableRowCells(block, row).map((cell, cellIndex) => (
                          <td key={`${block.id}-c-${cellIndex}`}>
                            <RichText text={cell} inline />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {block.caption ? <figcaption>{block.caption}</figcaption> : null}
            </figure>
          );
        }
        if (block.type === "youtube") {
          return <YouTubeBlock block={block} key={block.id} />;
        }
        return <PdfBlock block={block} key={block.id} />;
      })}
    </div>
  );
}
