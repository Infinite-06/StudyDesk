import { createHash } from "node:crypto";

function fingerprint(question: any): string {
  const stable = (value: any): any => Array.isArray(value)
    ? value.map(stable)
    : value && typeof value === "object"
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]))
      : value;
  return createHash("sha256").update(JSON.stringify(stable(question))).digest("hex");
}

export function bundledIdentity(
  course: string,
  chapter: string,
  question: any,
): string {
  return (
    question.id || [course, chapter, question.type, question.number].join("|")
  );
}
export function mergeBundledContent(state: any, bundled: any): any {
  const previous = new Set<string>(state.bundledQuestionIds || []);
  const current: string[] = [];
  const fingerprints: Record<string, string> = { ...(state.bundledQuestionFingerprints || {}) };
  if (!state.bank) {
    for (const c of bundled.courses)
      for (const ch of c.chapters)
        for (const q of ch.questions) {
          const id = bundledIdentity(c.name, ch.name, q);
          current.push(id);
          fingerprints[id] = fingerprint(q);
        }
    return { ...state, bundledQuestionIds: current, bundledQuestionFingerprints: fingerprints };
  }
  const bank = structuredClone(state.bank);
  const existingById = new Map<string, { questions: any[]; index: number }>();
  for (const c of bank.courses) for (const ch of c.chapters)
    ch.questions.forEach((q: any, index: number) =>
      existingById.set(bundledIdentity(c.name, ch.name, q), { questions: ch.questions, index }));
  for (const course of bundled.courses) {
    let targetCourse = bank.courses.find((c: any) => c.name === course.name);
    for (const chapter of course.chapters) {
      for (const question of chapter.questions) {
        const id = bundledIdentity(course.name, chapter.name, question);
        current.push(id);
        const oldFingerprint = fingerprints[id];
        fingerprints[id] = fingerprint(question);
        // Search globally: a user's chapter move must not create a duplicate.
        const existing = existingById.get(id);
        if (existing) {
          // Refresh untouched bundled content while preserving user edits.
          if (oldFingerprint && fingerprint(existing.questions[existing.index]) === oldFingerprint)
            existing.questions[existing.index] = structuredClone(question);
          continue;
        }
        if (previous.has(id)) continue;
        if (!targetCourse) {
          targetCourse = { ...course, chapters: [] };
          bank.courses.push(targetCourse);
        }
        let targetChapter = targetCourse.chapters.find(
          (ch: any) => ch.name === chapter.name,
        );
        if (!targetChapter) {
          targetChapter = { ...chapter, questions: [] };
          targetCourse.chapters.push(targetChapter);
        }
        if (
          !targetChapter.questions.some(
            (q: any) => bundledIdentity(course.name, chapter.name, q) === id,
          )
        )
          targetChapter.questions.push(question);
      }
    }
  }
  return { ...state, bank, bundledQuestionIds: [...new Set([...previous, ...current])], bundledQuestionFingerprints: fingerprints };
}
