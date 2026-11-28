const fs = require("fs"),
  assert = require("assert/strict"),
  crypto = require("crypto"),
  zlib = require("zlib");
const { retiredMilitaryChapters } = require("../dist-electron/retire-military");
const d = require("../seed/knowledge_outlines.json");
assert(!d.courses.some((c) => c.name === "军事理论"));
assert(!fs.readdirSync("seed/outlines").some((n) => n.startsWith("军事理论")));
const hashes = require("../docs/knowledge-preservation-v1.1.2.json");
for (const c of d.courses)
  assert.equal(
    crypto.createHash("sha256").update(JSON.stringify(c)).digest("hex"),
    hashes[c.name],
  );
console.log(
  "Military knowledge removed; no downloadable military DOCX; other knowledge unchanged.",
);
