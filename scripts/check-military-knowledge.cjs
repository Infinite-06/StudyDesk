const fs = require("fs"),
  assert = require("assert/strict"),
  crypto = require("crypto"),
  zlib = require("zlib");
const { retiredMilitaryChapters } = require("../dist-electron/retire-military");
const d = require("../seed/knowledge_outlines.json");
const c = d.courses.find((c) => c.name === "军事理论");
assert.equal(c.chapters.length, 7);
assert.equal(c.coverage.question_count, 182);
for (const ch of c.chapters) assert(!retiredMilitaryChapters.includes(ch.name));
const hashes = require("../docs/knowledge-preservation-v1.1.2.json");
for (const c of d.courses.filter((c) => c.name !== "军事理论"))
  assert.equal(
    crypto.createHash("sha256").update(JSON.stringify(c)).digest("hex"),
    hashes[c.name],
  );
const zip = fs.readFileSync("seed/outlines/军事理论_知识学习.docx");
let xml = "";
for (let pos = 0; pos < zip.length - 46; pos++) {
  if (zip.readUInt32LE(pos) !== 0x02014b50) continue;
  const size = zip.readUInt32LE(pos + 20),
    length = zip.readUInt16LE(pos + 28),
    name = zip.subarray(pos + 46, pos + 46 + length).toString();
  if (name !== "word/document.xml") continue;
  const local = zip.readUInt32LE(pos + 42),
    offset =
      local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
  const bytes = zip.subarray(offset, offset + size);
  xml = (
    zip.readUInt16LE(pos + 10) === 8 ? zlib.inflateRawSync(bytes) : bytes
  ).toString();
  break;
}
assert(xml);
for (const name of retiredMilitaryChapters) assert(!xml.includes(name), name);
for (const chapter of c.chapters)
  assert(xml.includes(chapter.name), chapter.name);
console.log(
  "Military knowledge passed: seven chapters, matching DOCX, removed headings absent, other course knowledge unchanged.",
);
