// Reads the text out of a CV file in the browser, so the file itself is never
// uploaded or stored. Also runs in Node for tests.

export const MAX_CV_BYTES = 5 * 1024 * 1024;

export const CV_ERRORS = {
  tooBig: "This file is over 5 MB. Upload a smaller file or paste your CV instead.",
  noText: "This PDF has no readable text. Paste your CV instead.",
  badPdf: "Couldn't read this PDF. Paste your CV instead.",
  badDocx: "Couldn't read this Word file. Save it as .docx or paste your CV instead.",
  emptyDocx: "This Word file has no text. Paste your CV instead.",
  kind: "Upload a PDF, .docx, .txt or .md file, or paste your CV.",
} as const;

export type CvKind = "pdf" | "docx" | "text";

export type CvExtract = { ok: true; text: string } | { ok: false; error: string };

export function cvKind(name: string): CvKind | null {
  const lower = name.trim().toLowerCase();
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".docx")) return "docx";
  if (lower.endsWith(".txt") || lower.endsWith(".md")) return "text";
  return null;
}

export async function extractCvText(bytes: Uint8Array, name: string): Promise<CvExtract> {
  const kind = cvKind(name);
  if (!kind) return { ok: false, error: CV_ERRORS.kind };
  if (bytes.byteLength > MAX_CV_BYTES) return { ok: false, error: CV_ERRORS.tooBig };
  if (kind === "text") return { ok: true, text: tidyLines(new TextDecoder().decode(bytes)) };
  if (kind === "docx") return docxText(bytes);
  return pdfText(bytes);
}

async function pdfText(bytes: Uint8Array): Promise<CvExtract> {
  let text = "";
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const result = await extractText(pdf, { mergePages: true });
    text = Array.isArray(result.text) ? result.text.join("\n") : result.text;
  } catch {
    return { ok: false, error: CV_ERRORS.badPdf };
  }
  const clean = tidyLines(text);
  if (!hasReadableText(clean)) return { ok: false, error: CV_ERRORS.noText };
  return { ok: true, text: clean };
}

async function docxText(bytes: Uint8Array): Promise<CvExtract> {
  let xml: string | null;
  try {
    xml = await zipEntryText(bytes, "word/document.xml");
  } catch {
    return { ok: false, error: CV_ERRORS.badDocx };
  }
  if (xml == null) return { ok: false, error: CV_ERRORS.badDocx };
  const clean = tidyLines(wordXmlText(xml));
  if (!hasReadableText(clean)) return { ok: false, error: CV_ERRORS.emptyDocx };
  return { ok: true, text: clean };
}

// A scanned PDF gives back a few stray characters at most.
export function hasReadableText(text: string): boolean {
  return text.replace(/\s+/g, "").length >= 20;
}

export function wordXmlText(xml: string): string {
  const withBreaks = xml
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<w:(br|cr)\b[^>]*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n");
  return decodeEntities(withBreaks.replace(/<[^>]+>/g, ""));
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

export function tidyLines(text: string): string {
  return text
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Finds one file in a zip (a .docx is a zip) and returns it as text.
async function zipEntryText(bytes: Uint8Array, wanted: string): Promise<string | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 65557); at -= 1) {
    if (view.getUint32(at, true) === 0x06054b50) {
      end = at;
      break;
    }
  }
  if (end < 0) throw new Error("Not a zip file");
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  for (let index = 0; index < count; index += 1) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error("Bad zip directory");
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const offset = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    if (name === wanted) {
      if (view.getUint32(offset, true) !== 0x04034b50) throw new Error("Bad zip entry");
      const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
      const data = bytes.subarray(start, start + size);
      if (method === 0) return new TextDecoder().decode(data);
      if (method === 8) return new TextDecoder().decode(await inflateRaw(data));
      throw new Error("Unsupported zip compression");
    }
    at += 46 + nameLength + extraLength + commentLength;
  }
  return null;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([new Uint8Array(data)]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
