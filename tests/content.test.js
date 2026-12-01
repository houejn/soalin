import { describe, expect, it } from "vitest";
import {
  blockHasContent,
  newBlock,
  parseTableText,
  tableRowCells,
  tableToText,
  youtubeId,
} from "../src/lib/content.ts";

describe("konten rangkuman", () => {
  it("mengubah teks tabel menjadi baris string (bukan nested array)", () => {
    const parsed = parseTableText("Nama | Nilai\nAlpha | 90\nBeta | 85");
    expect(parsed.headers).toEqual(["Nama", "Nilai"]);
    expect(parsed.rows).toEqual(["Alpha | 90", "Beta | 85"]);
    expect(Array.isArray(parsed.rows[0])).toBe(false);
    expect(tableRowCells({ ...newBlock("table"), ...parsed }, parsed.rows[0])).toEqual([
      "Alpha",
      "90",
    ]);
    expect(tableToText({ ...newBlock("table"), ...parsed })).toContain(
      "Alpha | 90",
    );
  });

  it("mengambil ID YouTube dari beberapa bentuk URL", () => {
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ",
    );
    expect(youtubeId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ",
    );
    expect(youtubeId("bukan url")).toBe("");
  });

  it("menganggap blok dengan isi sebagai konten", () => {
    const text = { ...newBlock("text"), text: "Halo" };
    const table = {
      ...newBlock("table"),
      headers: ["A"],
      rows: ["1"],
    };
    const empty = newBlock("text");
    expect(blockHasContent(text)).toBe(true);
    expect(blockHasContent(table)).toBe(true);
    expect(blockHasContent(empty)).toBe(false);
  });
});
