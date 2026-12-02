import type { ContentBlock, ContentBlockType, PostKind } from "../types";

export function newBlock(type: ContentBlockType): ContentBlock {
  const id = `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  if (type === "heading") return { id, type, level: 2, text: "" };
  if (type === "text") return { id, type, text: "" };
  if (type === "image") return { id, type, src: "", alt: "", caption: "" };
  if (type === "table") {
    return { id, type, headers: ["Kolom 1", "Kolom 2"], rows: [" | "] };
  }
  if (type === "youtube") return { id, type, url: "", title: "" };
  return { id, type, url: "", title: "" };
}

export function youtubeId(value: string): string {
  const text = String(value || "").trim();
  if (!text) return "";
  try {
    const url = new URL(text);
    if (url.hostname.includes("youtu.be")) {
      return url.pathname.split("/").filter(Boolean)[0] || "";
    }
    if (url.hostname.includes("youtube.com")) {
      if (url.searchParams.get("v")) return url.searchParams.get("v") || "";
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts[0] === "embed" || parts[0] === "shorts") return parts[1] || "";
    }
  } catch {
    if (/^[a-zA-Z0-9_-]{11}$/.test(text)) return text;
  }
  return "";
}

export function parseTableText(text: string): {
  headers: string[];
  rows: string[];
} {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = lines[0].split("|").map((cell) => cell.trim());
  const rows = lines.slice(1).map((line) =>
    headers
      .map((_, index) => line.split("|")[index]?.trim() || "")
      .join(" | "),
  );
  return { headers, rows };
}

export function tableToText(block: ContentBlock): string {
  const headers = block.headers || [];
  const rows = block.rows || [];
  return [headers.join(" | "), ...rows].join("\n");
}

export function tableRowCells(block: ContentBlock, row: string): string[] {
  return (block.headers || []).map((_, index) => {
    return row.split("|")[index]?.trim() || "";
  });
}

export function blockPlainText(block: ContentBlock): string {
  if (block.type === "text" || block.type === "heading") return block.text || "";
  if (block.type === "image") return block.caption || block.alt || "";
  if (block.type === "youtube" || block.type === "pdf") {
    return block.title || "";
  }
  if (block.type === "table") {
    return [block.headers || [], ...(block.rows || [])]
      .flat()
      .join(" ")
      .replace(/\|/g, " ");
  }
  return "";
}

export function firstImage(blocks: ContentBlock[]): string {
  return blocks.find((block) => block.type === "image" && block.src)?.src || "";
}

export function blocksPlainText(blocks: ContentBlock[]): string {
  return blocks
    .map(blockPlainText)
    .filter(Boolean)
    .join(" ")
    .replace(/\${1,2}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildExcerpt(blocks: ContentBlock[], max = 180) {
  const text = blocksPlainText(blocks).replace(/\s+/g, " ");
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function blockTypeLabel(type: ContentBlockType) {
  if (type === "heading") return "Judul bagian";
  if (type === "text") return "Teks / LaTeX";
  if (type === "image") return "Gambar";
  if (type === "table") return "Tabel";
  if (type === "youtube") return "YouTube";
  return "PDF";
}

export function kindLabel(kind: PostKind) {
  if (kind === "buku") return "Buku";
  if (kind === "artikel") return "Artikel";
  return "Rangkuman";
}

export function contentSize(blocks: ContentBlock[]) {
  return JSON.stringify(blocks).length;
}

export function blockHasContent(block: ContentBlock): boolean {
  if (block.type === "text" || block.type === "heading") {
    return Boolean(block.text?.trim());
  }
  if (block.type === "table") {
    return Boolean(block.headers?.length) && Boolean(block.rows?.length);
  }
  if (block.type === "image") {
    return Boolean(block.src?.trim());
  }
  return Boolean(block.url?.trim());
}

export function isExternalUrl(value: string) {
  return /^https?:\/\//i.test(String(value || "").trim());
}
