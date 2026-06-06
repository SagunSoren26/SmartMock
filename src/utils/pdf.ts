import * as pdfjsLib from "pdfjs-dist";
// Inline the worker source so the whole app works as a single HTML file.
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?raw";

const workerBlob = new Blob([workerSrc], { type: "text/javascript" });
pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(workerBlob);

interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
  hasEOL?: boolean;
}

/**
 * Extract text from a PDF with robust layout reconstruction.
 *
 * This properly handles complex scripts such as Bengali by:
 *  - grouping glyph runs into lines using their Y position
 *  - sorting each line left-to-right by X position
 *  - inserting spaces only where there is a real horizontal gap
 *    (so conjuncts / matra glyphs are not split apart)
 */
export async function extractTextFromPdf(
  file: File,
  onProgress?: (page: number, total: number) => void
): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({
    data: arrayBuffer,
    // Improves text extraction for many non-latin / embedded fonts
    useSystemFonts: true,
    isEvalSupported: false,
  }).promise;

  const numPages = pdf.numPages;
  const pageTexts: string[] = [];

  for (let p = 1; p <= numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent({
      // keep marked content so spacing hints survive
      includeMarkedContent: false,
    } as never);

    const items = (content.items as PdfTextItem[]).filter(
      (it) => typeof it.str === "string"
    );

    // Group into rows by Y (transform[5]).
    interface Row {
      y: number;
      items: PdfTextItem[];
    }
    const rows: Row[] = [];
    const yTol = 3.5;

    for (const it of items) {
      const y = it.transform[5];
      let row = rows.find((r) => Math.abs(r.y - y) <= yTol);
      if (!row) {
        row = { y, items: [] };
        rows.push(row);
      }
      row.items.push(it);
    }

    // Sort rows top -> bottom (PDF Y grows upward)
    rows.sort((a, b) => b.y - a.y);

    const lines: string[] = [];
    for (const row of rows) {
      // Sort glyph runs left -> right
      row.items.sort((a, b) => a.transform[4] - b.transform[4]);

      let line = "";
      let prevEndX: number | null = null;
      for (const it of row.items) {
        const x = it.transform[4];
        const w = it.width || 0;
        // average glyph width to decide whether a gap = space
        const fontSize = Math.abs(it.transform[0]) || it.height || 10;
        const spaceThreshold = fontSize * 0.28;

        if (prevEndX !== null) {
          const gap = x - prevEndX;
          if (gap > spaceThreshold && !/\s$/.test(line) && it.str !== "") {
            line += " ";
          }
        }
        line += it.str;
        prevEndX = x + w;
      }
      const trimmed = line.replace(/[ \t]+/g, " ").trim();
      if (trimmed) lines.push(trimmed);
    }

    pageTexts.push(lines.join("\n"));
    onProgress?.(p, numPages);
  }

  // Join pages with a separator newline
  return pageTexts.join("\n").normalize("NFC");
}
