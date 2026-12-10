import assert from "node:assert/strict";
import test from "node:test";
import { deflateRawSync } from "node:zlib";
import { CV_ERRORS, cvKind, extractCvText, MAX_CV_BYTES, wordXmlText } from "./cv-extract";
import { storeZip } from "./zip-store";

test("a PDF with text comes back as text", async () => {
  const result = await extractCvText(pdf(["Ada Lovelace", "Experience: Analytical Engine notes, 1843"]), "cv.pdf");
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.match(result.text, /Ada Lovelace/);
    assert.match(result.text, /Analytical Engine notes, 1843/);
  }
});

test("a scanned PDF with no text asks to paste instead", async () => {
  const result = await extractCvText(pdf([]), "scan.pdf");
  assert.deepEqual(result, { ok: false, error: CV_ERRORS.noText });
  assert.equal(CV_ERRORS.noText, "This PDF has no readable text. Paste your CV instead.");
});

test("a broken PDF says so", async () => {
  const result = await extractCvText(new TextEncoder().encode("not a pdf at all"), "cv.pdf");
  assert.deepEqual(result, { ok: false, error: CV_ERRORS.badPdf });
});

test("a .docx keeps paragraphs, tabs and characters", async () => {
  const xml = docXml(["Grace Hopper", "Skills:\tCOBOL &amp; compilers", "Education"]);
  for (const zip of [storeZip([{ name: "word/document.xml", data: new TextEncoder().encode(xml) }]), deflatedZip("word/document.xml", xml)]) {
    const result = await extractCvText(zip, "Grace.DOCX");
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.text, "Grace Hopper\nSkills: COBOL & compilers\nEducation");
  }
});

test("a docx without a document, or an empty one, says so", async () => {
  const other = storeZip([{ name: "word/styles.xml", data: new TextEncoder().encode("<x/>") }]);
  assert.deepEqual(await extractCvText(other, "cv.docx"), { ok: false, error: CV_ERRORS.badDocx });
  assert.deepEqual(await extractCvText(new TextEncoder().encode("plain"), "cv.docx"), { ok: false, error: CV_ERRORS.badDocx });
  const empty = storeZip([{ name: "word/document.xml", data: new TextEncoder().encode(docXml([])) }]);
  assert.deepEqual(await extractCvText(empty, "cv.docx"), { ok: false, error: CV_ERRORS.emptyDocx });
});

test("files over 5 MB and other types are refused", async () => {
  const big = new Uint8Array(MAX_CV_BYTES + 1);
  assert.deepEqual(await extractCvText(big, "cv.pdf"), { ok: false, error: CV_ERRORS.tooBig });
  assert.deepEqual(await extractCvText(big, "cv.docx"), { ok: false, error: CV_ERRORS.tooBig });
  assert.deepEqual(await extractCvText(new Uint8Array(10), "cv.pages"), { ok: false, error: CV_ERRORS.kind });
  assert.equal(cvKind("CV.PDF"), "pdf");
  assert.equal(cvKind("notes.md"), "text");
  assert.equal(cvKind("cv.doc"), null);
});

test("word XML breaks become line breaks", () => {
  assert.equal(wordXmlText('<w:p><w:r><w:t>One</w:t><w:br/><w:t>Two</w:t></w:r></w:p>'), "One\nTwo\n");
});

function docXml(paragraphs: string[]): string {
  const body = paragraphs
    .map((line) => `<w:p><w:r>${line.split("\t").map((part) => `<w:t xml:space="preserve">${part}</w:t>`).join("<w:tab/>")}</w:r></w:p>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`;
}

// A one-entry zip with a deflated file, the way Word writes it.
function deflatedZip(name: string, text: string): Uint8Array {
  const raw = new TextEncoder().encode(text);
  const data = deflateRawSync(raw);
  const nameBytes = new TextEncoder().encode(name);
  const crc = crc32(raw);
  const local = new Uint8Array(30 + nameBytes.length);
  const lv = new DataView(local.buffer);
  lv.setUint32(0, 0x04034b50, true);
  lv.setUint16(4, 20, true);
  lv.setUint16(8, 8, true);
  lv.setUint32(14, crc, true);
  lv.setUint32(18, data.length, true);
  lv.setUint32(22, raw.length, true);
  lv.setUint16(26, nameBytes.length, true);
  local.set(nameBytes, 30);
  const central = new Uint8Array(46 + nameBytes.length);
  const cv = new DataView(central.buffer);
  cv.setUint32(0, 0x02014b50, true);
  cv.setUint16(6, 20, true);
  cv.setUint16(10, 8, true);
  cv.setUint32(16, crc, true);
  cv.setUint32(20, data.length, true);
  cv.setUint32(24, raw.length, true);
  cv.setUint16(28, nameBytes.length, true);
  cv.setUint32(42, 0, true);
  central.set(nameBytes, 46);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, 1, true);
  ev.setUint16(10, 1, true);
  ev.setUint32(12, central.length, true);
  ev.setUint32(16, local.length + data.length, true);
  const out = new Uint8Array(local.length + data.length + central.length + end.length);
  out.set(local, 0);
  out.set(data, local.length);
  out.set(central, local.length + data.length);
  out.set(end, local.length + data.length + central.length);
  return out;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// A small valid PDF. With no lines it is a blank page, like a scan with no text layer.
function pdf(lines: string[]): Uint8Array {
  const content = lines.map((line, index) => `BT /F1 12 Tf 72 ${720 - index * 18} Td (${line.replace(/[()\\]/g, "\\$&")}) Tj ET`).join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}
