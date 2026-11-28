const assert = require("node:assert/strict");
const {
  retireMilitaryChapters,
  retiredMilitaryChapters,
} = require("../dist-electron/retire-military");
const archive = require("../curation/retired-military-chapters.json");
const id = (q) =>
  q.id || ["军事理论", archive.chapters[0].name, q.type, q.number].join("|");
const retired = id(archive.chapters[0].questions[0]);
const notes = { old: "保留" },
  wrong = { old: true },
  history = [{ score: 100 }];
const state = {
  bank: {
    courses: [
      {
        name: "军事理论",
        chapters: [
          ...archive.chapters,
          {
            name: "保留章",
            questions: [{ id: "keep", question: "保留题", type: "单选题" }],
          },
        ],
      },
      {
        name: "其他课",
        chapters: [
          {
            name: retiredMilitaryChapters[0],
            questions: [{ id: "other", question: "其他题", type: "单选题" }],
          },
        ],
      },
    ],
  },
  notes,
  wrong,
  history,
  progress: {
    question_ids: [retired, "keep", "other"],
    answers: { [retired]: "A", keep: "B", other: "C" },
    current_page: 3,
    submitted: true,
  },
};
const result = retireMilitaryChapters(state);
assert.equal(result.bank.courses[0].chapters.length, 1);
assert.equal(result.bank.courses[1].chapters.length, 1);
assert.deepEqual(result.progress, {
  question_ids: ["keep", "other"],
  answers: { keep: "B", other: "C" },
  current_page: 0,
  submitted: false,
});
assert.strictEqual(result.notes, notes);
assert.strictEqual(result.wrong, wrong);
assert.strictEqual(result.history, history);
assert.equal(
  retireMilitaryChapters({
    ...state,
    progress: { question_ids: [retired], answers: { [retired]: "A" } },
  }).progress,
  null,
);
const untouched = {
  question_ids: ["keep"],
  answers: { keep: "A" },
  current_page: 2,
  submitted: true,
};
assert.strictEqual(
  retireMilitaryChapters({ ...state, progress: untouched }).progress,
  untouched,
);
assert.equal(
  retireMilitaryChapters({ progress: { question_ids: [retired] } }).progress,
  null,
);
assert.deepEqual(retireMilitaryChapters(result), result);
assert.equal(
  archive.chapters.reduce((n, c) => n + c.questions.length, 0),
  387,
);
const seed = require("../seed/questions.json");
assert.equal(
  seed.courses
    .find((c) => c.name === "军事理论")
    .chapters.reduce((n, c) => n + c.questions.length, 0),
  266,
);
console.log(
  "Military retirement passed: fourteen exact chapters, 387 archived, 266 retained, other course preserved, partial/empty/unchanged progress, notes/wrong/history retained, idempotent.",
);

// Legacy progress can exist without its original bank after an upgrade.
const allRetiredIds = archive.chapters.flatMap((c) =>
  c.questions.map(
    (q) => q.id || ["军事理论", c.name, q.type, q.number].join("|"),
  ),
);
assert.equal(
  retireMilitaryChapters({ progress: { question_ids: allRetiredIds } })
    .progress,
  null,
);
assert.equal(retiredMilitaryChapters.length, 14);
assert.equal(
  seed.courses.find((c) => c.name === "军事理论").chapters.length,
  8,
);
