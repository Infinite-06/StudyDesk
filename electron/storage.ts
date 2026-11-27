import fs from "node:fs/promises";
import path from "node:path";

export const STATE_VERSION = 1;
const MAX_STATE_BYTES = 150 * 1024 * 1024;

export function validateState(value: any): void {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("学习备份必须是 JSON 对象");
  if (value.schemaVersion && value.schemaVersion > STATE_VERSION)
    throw Error("备份来自更新版本，请先升级软件");
  if (!value.bank || !Array.isArray(value.bank.courses))
    throw Error("备份缺少有效的课程题库");
  for (const course of value.bank.courses) {
    if (typeof course.name !== "string" || !Array.isArray(course.chapters))
      throw Error("课程格式无效");
    for (const chapter of course.chapters) {
      if (typeof chapter.name !== "string" || !Array.isArray(chapter.questions))
        throw Error("章节格式无效");
      for (const q of chapter.questions) {
        if (!q || typeof q.question !== "string" || typeof q.type !== "string")
          throw Error("题目格式无效");
      }
    }
  }
  if (Buffer.byteLength(JSON.stringify(value)) > MAX_STATE_BYTES)
    throw Error("学习数据超过 150 MB，请先导出并清理过大的图片笔记");
}

export function sanitize(value: any): any {
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(
          ([key]) =>
            ![
              "apiKey",
              "encryptedKey",
              "__proto__",
              "prototype",
              "constructor",
            ].includes(key),
        )
        .map(([key, child]) => [
          key,
          key === "settings" ? withoutSecret(child) : sanitize(child),
        ]),
    );
  }
  return value;
}
function withoutSecret(value: any) {
  const result = sanitize({ ...value });
  delete result.key;
  return result;
}

export class StateStore {
  private pending: Promise<void> = Promise.resolve();
  constructor(public readonly filename: string) {}
  async load(): Promise<{ state: any; recovered: boolean }> {
    try {
      const state = JSON.parse(await fs.readFile(this.filename, "utf8"));
      validateState(state);
      return { state, recovered: false };
    } catch (error: any) {
      try {
        const state = JSON.parse(
          await fs.readFile(this.filename + ".bak", "utf8"),
        );
        validateState(state);
        return { state, recovered: true };
      } catch (backupError: any) {
        if (error.code === "ENOENT" && backupError.code === "ENOENT")
          return { state: {}, recovered: false };
        throw Error(
          "学习数据和自动备份均无法读取。请保留数据目录并从导出的备份恢复。",
        );
      }
    }
  }
  save(value: any): Promise<void> {
    const state = sanitize(value);
    validateState(state);
    state.schemaVersion = STATE_VERSION;
    const serialized = JSON.stringify(state, null, 2);
    const operation = this.pending
      .catch(() => {})
      .then(async () => {
        await fs.mkdir(path.dirname(this.filename), { recursive: true });
        const temporary = this.filename + ".tmp";
        const handle = await fs.open(temporary, "w");
        try {
          await handle.writeFile(serialized, "utf8");
          await handle.sync();
        } finally {
          await handle.close();
        }
        try {
          const previous = JSON.parse(await fs.readFile(this.filename, "utf8"));
          validateState(previous);
          await fs.copyFile(this.filename, this.filename + ".bak");
        } catch (error: any) {
          if (error.code !== "ENOENT" && error.code !== undefined) throw error;
        }
        await fs.rename(temporary, this.filename);
      });
    this.pending = operation;
    return operation;
  }
  async flush(): Promise<void> {
    await this.pending;
  }
}
