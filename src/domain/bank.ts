import { displayQuestion } from "../questions";
import type { QuestionBank, Question } from "../types";
const TYPES = new Set(["单选题", "多选题", "判断题", "填空题", "综合题"]);
export function validateBank(value: unknown): QuestionBank {
  const payload = value as any;
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.questions)
      ? payload.questions
      : null;
  if (rows) {
    const courses: any[] = [];
    for (const row of rows) {
      if (!row || typeof row !== "object") throw Error("题目必须为对象");
      const name = row.course || row["课程"] || "自定义课程",
        chapterName = row.chapter || row["章节"] || "未分章";
      let course = courses.find((c) => c.name === name);
      if (!course) {
        course = { name, chapters: [] };
        courses.push(course);
      }
      let chapter = course.chapters.find((ch: any) => ch.name === chapterName);
      if (!chapter) {
        chapter = { name: chapterName, questions: [] };
        course.chapters.push(chapter);
      }
      chapter.questions.push(row);
    }
    value = { courses };
  }
  if (
    !value ||
    typeof value !== "object" ||
    !Array.isArray((value as QuestionBank).courses)
  )
    throw Error("题库必须包含 courses 数组");
  const bank = structuredClone(value as QuestionBank);
  const names = new Set<string>();
  bank.courses.forEach((course, ci) => {
    if (
      typeof course.name !== "string" ||
      !course.name.trim() ||
      !Array.isArray(course.chapters)
    )
      throw Error("第 " + (ci + 1) + " 门课程缺少名称或章节数组");
    if (names.has(course.name))
      throw Error("导入文件包含重复课程名 " + course.name);
    names.add(course.name);
    const chapterNames = new Set<string>();
    course.chapters.forEach((chapter, chi) => {
      if (
        typeof chapter.name !== "string" ||
        !chapter.name.trim() ||
        !Array.isArray(chapter.questions)
      )
        throw Error(course.name + " 第 " + (chi + 1) + " 章结构无效");
      if (chapterNames.has(chapter.name))
        throw Error("重复章节名 " + chapter.name);
      chapterNames.add(chapter.name);
      chapter.questions.forEach((q, i) => {
        const raw = q as any;
        q.question = raw.question || raw["题目"] || raw["题干"] || raw.stem;
        const aliases: Record<string, string> = {
          single: "单选题",
          single_choice: "单选题",
          multiple: "多选题",
          multiple_choice: "多选题",
          true_false: "判断题",
          blank: "填空题",
          单选: "单选题",
          多选: "多选题",
          判断: "判断题",
          填空: "填空题",
          综合: "综合题",
        };
        q.type =
          aliases[raw.type || raw["题型"] || raw.kind] ||
          raw.type ||
          raw["题型"] ||
          raw.kind;
        const answer = raw.answer ?? raw["答案"] ?? "";
        q.answer = Array.isArray(answer) ? answer.join("") : String(answer);
        const options = raw.options || raw["选项"] || [];
        q.options = Array.isArray(options)
          ? options.map((o: any, j: number) =>
              typeof o === "string"
                ? { key: String.fromCharCode(65 + j), text: o }
                : o,
            )
          : Object.entries(options).map(([key, text]) => ({
              key,
              text: String(text),
            }));
        if (typeof q.question !== "string" || !q.question.trim())
          throw Error("题干不能为空");
        Object.assign(q, displayQuestion(q));
        const label =
          course.name + " / " + chapter.name + " 第 " + (i + 1) + " 题";
        if (typeof q.question !== "string" || !q.question.trim())
          throw Error(label + " 缺少题干");
        if (!TYPES.has(q.type)) throw Error(label + " 题型不支持");
        if (q.answer !== undefined && typeof q.answer !== "string")
          throw Error(label + " answer 应为字符串");
        if (
          q.options !== undefined &&
          (!Array.isArray(q.options) ||
            q.options.some(
              (o) => typeof o.key !== "string" || typeof o.text !== "string",
            ))
        )
          throw Error(label + " 选项格式无效");
        if (
          q.options &&
          new Set(q.options.map((o) => o.key)).size !== q.options.length
        )
          throw Error(label + " 选项字母重复");
        if (["单选题", "多选题"].includes(q.type)) {
          if ((q.options?.length || 0) < 2)
            throw Error(label + " 至少需要两个选项");
          const keys = new Set(q.options!.map((o) => o.key));
          if (
            q.answer &&
            !/待查|不确定|参考/.test(q.answer) &&
            [...q.answer.replace(/[ ,，、]/g, "")].some((k) => !keys.has(k))
          )
            throw Error(label + " 答案不在选项中");
        }
        q.id =
          q.id ||
          [course.name, chapter.name, q.type, q.number ?? i + 1].join("|");
      });
    });
  });
  return bank;
}
function fingerprint(q: Question) {
  return JSON.stringify([
    q.question,
    q.type,
    q.options,
    q.answer,
    q.source,
    q.sources,
  ]);
}
export function mergeBanks(current: QuestionBank, incoming: QuestionBank) {
  const bank = structuredClone(current);
  let added = 0,
    skipped = 0,
    renamed = 0;
  const ids = new Set(
    bank.courses.flatMap((c) =>
      c.chapters.flatMap((ch) => ch.questions.map((q) => q.id)),
    ),
  );
  for (const course of incoming.courses) {
    let target = bank.courses.find((c) => c.name === course.name);
    if (!target) {
      target = { name: course.name, chapters: [] };
      bank.courses.push(target);
    }
    for (const chapter of course.chapters) {
      let destination = target.chapters.find((ch) => ch.name === chapter.name);
      if (!destination) {
        destination = { name: chapter.name, questions: [] };
        target.chapters.push(destination);
      }
      const content = new Set(destination.questions.map(fingerprint));
      for (const source of chapter.questions) {
        const hash = fingerprint(source);
        if (content.has(hash)) {
          skipped++;
          continue;
        }
        const q = { ...source };
        if (ids.has(q.id)) {
          q.id = crypto.randomUUID();
          renamed++;
        }
        ids.add(q.id);
        content.add(hash);
        destination.questions.push(q);
        added++;
      }
    }
  }
  return { bank, added, skipped, renamed };
}
