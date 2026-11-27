import type { Question } from "./types";
type Q = Question;
export function flatten(bank: any): Q[] {
  return (bank?.courses || []).flatMap((c: any) =>
    c.chapters.flatMap((ch: any) =>
      ch.questions.map((q: any) => ({
        ...displayQuestion(q),
        course: c.name,
        chapter: ch.name,
        id: q.id || [c.name, ch.name, q.type, q.number].join("|"),
      })),
    ),
  );
}
const normal = (x: any) =>
  String(x ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s/g, "");
const choice = (x: any) =>
  [
    ...new Set(
      (Array.isArray(x) ? x.join("") : String(x))
        .toUpperCase()
        .match(/[A-Z]/g) || [],
    ),
  ]
    .sort()
    .join("");
function similarity(a: string, b: string): number {
  function matches(a0: number, a1: number, b0: number, b1: number): number {
    let length = 0,
      ai = a0,
      bi = b0;
    for (let i = a0; i < a1; i++)
      for (let j = b0; j < b1; j++) {
        let n = 0;
        while (i + n < a1 && j + n < b1 && a[i + n] === b[j + n]) n++;
        if (n > length) {
          length = n;
          ai = i;
          bi = j;
        }
      }
    return length
      ? length +
          matches(a0, ai, b0, bi) +
          matches(ai + length, a1, bi + length, b1)
      : 0;
  }
  return a.length + b.length
    ? (2 * matches(0, a.length, 0, b.length)) / (a.length + b.length)
    : 1;
}
const tf = (x: any) =>
  /^(√|对|正确|是|true|1)$/i.test(String(x))
    ? "√"
    : /^(×|错|错误|否|false|0)$/i.test(String(x))
      ? "×"
      : "";
export function judge(q: Q, value: any): boolean | null {
  const answer = String(q.answer ?? "");
  if (
    !answer ||
    q.needsReview ||
    q.needs_review ||
    ["unverified", "conflict"].includes(q.answerStatus || "") ||
    ["unverified", "conflict"].includes(q.answer_status || "")
  )
    return null;
  if (q.type === "判断题") return tf(answer) ? tf(value) === tf(answer) : null;
  if (
    ["单选题", "多选题"].includes(q.type) ||
    (q.type === "综合题" && /^[A-Z ,]+$/.test(answer))
  )
    return choice(answer) ? choice(value) === choice(answer) : null;
  if (
    normal(value) === normal(answer) &&
    !/答案不唯一|待查|没查到|不确定|参考/.test(answer)
  )
    return true;
  const variants = [
    answer,
    ...answer.split(/[；;|/、]|或者|或/),
    ...Array.from(answer.matchAll(/([^（(;；]*)[（(]([^）)]+)[）)]/g)).flatMap(
      (m) => [m[1], m[2]],
    ),
  ];
  const u = normal(value);
  const match =
    !!u &&
    variants.some((v) => {
      const a = normal(
        v.replace(
          /[（(]\s*(答案不唯一|参考答案|答案|通常[^）)]*|一般[^）)]*)\s*[）)]/g,
          "",
        ),
      );
      const min = Math.min(u.length, a.length),
        max = Math.max(u.length, a.length);
      return (
        u === a ||
        (min > 2 &&
          (((u.includes(a) || a.includes(u)) && min / max >= 0.55) ||
            similarity(u, a) >= (max <= 4 ? 0.88 : 0.82)))
      );
    });
  return match
    ? true
    : /答案不唯一|待查|没查到|不确定|参考/.test(answer)
      ? null
      : false;
}

// Presentation normalization preserves original stored question data and IDs.
export function displayQuestion(q: Question): Question {
  const seen = new Set<string>();
  const options = (q.options || [])
    .filter((o) => {
      if (!o || !o.key || seen.has(o.key.trim().toUpperCase())) return false;
      seen.add(o.key.trim().toUpperCase());
      return true;
    })
    .map((o) => ({ key: o.key.trim().toUpperCase(), text: o.text.trim() }));
  if (options.length) return { ...q, options };
  const text = q.question.replace(/\s+/g, " ").trim();
  const matches = [...text.matchAll(/(?:^|\s)([A-E])(?:[.．、]|(?=\s))\s+/g)];
  if (matches.length < 2 || text.slice(0, matches[0].index).trim().length < 4)
    return q;
  const derived = matches.map((m, i) => ({
    key: m[1],
    text: text
      .slice(m.index! + m[0].length, matches[i + 1]?.index ?? text.length)
      .trim(),
  }));
  const unique = derived.filter(
    (o, i) => o.text && derived.findIndex((x) => x.key === o.key) === i,
  );
  return unique.length >= 2
    ? {
        ...q,
        question: text.slice(0, matches[0].index).trim(),
        options: unique,
      }
    : q;
}
