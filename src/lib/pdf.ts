/**
 * Unduh PDF.
 *
 * Jalur utama: render elemen ke canvas lalu susun PDF bergambar memakai
 * html2canvas + jsPDF. Jika library gagal (mis. gambar cross-origin), dipakai
 * fallback PDF teks tanpa dependency.
 *
 * Catatan deploy: html2canvas dan jsPDF ada di dependencies. Pastikan
 * package.json dan package-lock.json ikut terpasang di Vercel.
 */

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 48;
const FONT_SIZE = 10.5;
const LEADING = 14;
const MAX_CHARS = 96;
const LINES_PER_PAGE = 53;

function safeFilename(filename: string): string {
  return (
    filename
      .replace(/[\\/:*?"<>|]+/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 90) || "soalin"
  );
}

async function downloadImagePdf(
  element: HTMLElement,
  filename: string,
): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
    ignoreElements: (node) =>
      node instanceof HTMLElement &&
      (node.classList.contains("icon-button") ||
        node.classList.contains("page-actions") ||
        node.classList.contains("review-filters") ||
        node.classList.contains("result-footer-actions") ||
        node.classList.contains("toast") ||
        node.classList.contains("loading-overlay") ||
        node.classList.contains("no-pdf")),
  });
  if (!canvas.width || !canvas.height) {
    throw new Error("Halaman tidak dapat dirender.");
  }

  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  const imageHeight = (canvas.height * contentWidth) / canvas.width;
  const image = canvas.toDataURL("image/jpeg", 0.92);

  let heightLeft = imageHeight;
  let position = margin;
  pdf.addImage(image, "JPEG", margin, position, contentWidth, imageHeight);
  heightLeft -= pageHeight - margin * 2;

  while (heightLeft > 0) {
    position = margin - (imageHeight - heightLeft);
    pdf.addPage();
    pdf.addImage(image, "JPEG", margin, position, contentWidth, imageHeight);
    heightLeft -= pageHeight - margin * 2;
  }

  pdf.save(`${safeFilename(filename)}.pdf`);
}

function normalize(value: string): string {
  return value
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201c|\u201d/g, '"')
    .replace(/\u2013|\u2014/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00a0/g, " ")
    .replace(/[^\x20-\x7e\n]/g, "");
}

function escapePdf(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrap(line: string): string[] {
  const clean = normalize(line).replace(/\s+/g, " ").trim();
  if (!clean) return [""];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (`${current} ${word}`.length <= MAX_CHARS) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildPdf(lines: string[]): Uint8Array {
  const pages: string[][] = [];
  for (let index = 0; index < lines.length; index += LINES_PER_PAGE) {
    pages.push(lines.slice(index, index + LINES_PER_PAGE));
  }
  if (pages.length === 0) pages.push(["Tidak ada teks."]);

  const objects: string[] = [];
  const pageIds = pages.map((_, index) => 4 + index * 2);
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  );
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");

  pages.forEach((pageLines, index) => {
    const pageId = pageIds[index];
    const contentId = pageId + 1;
    const stream = [
      "BT",
      `/F1 ${FONT_SIZE} Tf`,
      `${LEADING} TL`,
      `${MARGIN} ${PAGE_HEIGHT - MARGIN} Td`,
      ...pageLines.map((line) => `(${escapePdf(line)}) Tj T*`),
      "ET",
    ].join("\n");
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    objects.push(
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
  });

  const header = "%PDF-1.4\n";
  let body = header;
  const offsets: number[] = [0];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = body.length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += "0000000000 65535 f \n";
  offsets.slice(1).forEach((offset) => {
    body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const bytes = new Uint8Array(body.length);
  for (let index = 0; index < body.length; index += 1) {
    bytes[index] = body.charCodeAt(index) & 0xff;
  }
  return bytes;
}

function downloadTextPdf(element: HTMLElement, filename: string): void {
  const clone = element.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll(
      ".icon-button, .page-actions, .button, .breadcrumbs, .review-filters, .result-footer-actions, .toast, .loading-overlay, .no-pdf",
    )
    .forEach((node) => node.remove());

  clone.style.position = "fixed";
  clone.style.left = "-10000px";
  clone.style.top = "0";
  clone.style.width = `${element.getBoundingClientRect().width || 760}px`;
  clone.style.background = "#ffffff";
  clone.style.zIndex = "-1";
  document.body.appendChild(clone);
  const text = (clone.innerText || clone.textContent || "").trim();
  clone.remove();
  if (!text) throw new Error("Tidak ada teks untuk dibuat PDF.");

  const lines = text
    .split(/\r?\n/)
    .flatMap((line) => wrap(line))
    .filter((line, index, all) => line || all[index - 1]);

  const bytes = buildPdf(lines);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: "application/pdf",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeFilename(filename)}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function downloadElementPdf(
  element: HTMLElement,
  filename: string,
): Promise<void> {
  try {
    await downloadImagePdf(element, filename);
  } catch (error) {
    console.warn("PDF bergambar gagal, memakai PDF teks.", error);
    downloadTextPdf(element, filename);
  }
}
