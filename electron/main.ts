import { app, BrowserWindow, ipcMain, dialog, shell } from "electron";
import fs from "node:fs/promises";
import path from "node:path";
import { mergeBundledContent } from "./migrations";
import {
  retireMilitaryChapters,
  retiredMilitaryChapters,
} from "./retire-military";
import { explain, cancelAI } from "./ai";
import { StateStore, sanitize, validateState } from "./storage";

if (process.env.STUDYDESK_DATA_DIR)
  app.setPath("userData", path.resolve(process.env.STUDYDESK_DATA_DIR));
let window: BrowserWindow;
let writing: Promise<unknown> = Promise.resolve();
const seed = () =>
  app.isPackaged
    ? path.join(process.resourcesPath, "seed")
    : path.resolve(__dirname, "../seed");
const data = () =>
  app.isPackaged
    ? path.join(process.resourcesPath, "data")
    : path.resolve(__dirname, "../data");
const stateFile = () => path.join(app.getPath("userData"), "study-state.json");
async function read(file: string, fallback: any = null): Promise<any> {
  try {
    const stat = await fs.stat(file);
    if (stat.size > 150 * 1024 * 1024) throw Error("JSON 文件超过 150 MB 限制");
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (e: any) {
    if (e.code === "ENOENT") return fallback;
    throw e;
  }
}
const store = () => (storage ??= new StateStore(stateFile()));
let storage: StateStore | undefined;
const clean = sanitize;
async function saveJson(value: any, name: string) {
  const target = await dialog.showSaveDialog(window, {
    defaultPath: path.basename(name || "backup.json"),
    filters: [{ name: "JSON", extensions: ["json"] }],
  });
  if (target.canceled || !target.filePath) return false;
  await fs.writeFile(
    target.filePath,
    JSON.stringify(clean(value), null, 2),
    "utf8",
  );
  return true;
}
const lock = app.requestSingleInstanceLock();
if (!lock) app.quit();
app.on("second-instance", () => {
  if (window) {
    if (window.isMinimized()) window.restore();
    window.focus();
  }
});
let quitting = false;
app.on("before-quit", (event) => {
  if (quitting) return;
  event.preventDefault();
  writing
    .catch(() => {})
    .finally(() => {
      quitting = true;
      app.quit();
    });
});
function handle(
  channel: string,
  listener: (event: Electron.IpcMainInvokeEvent, ...args: any[]) => any,
) {
  ipcMain.handle(channel, (event, ...args) => {
    if (
      event.sender !== window.webContents ||
      event.senderFrame !== window.webContents.mainFrame
    )
      throw Error("无效的调用来源");
    return listener(event, ...args);
  });
}
app.whenReady().then(() => {
  if (!lock) return;
  window = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 960,
    minHeight: 680,
    title: "StudyDesk",
    icon: app.isPackaged
      ? path.join(process.resourcesPath, "icon.png")
      : path.resolve(__dirname, "../assets/icon.png"),
    backgroundColor: "#f3f7ff",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  window.webContents.session.setPermissionRequestHandler(
    (_contents, _permission, callback) => callback(false),
  );
  window.webContents.session.setPermissionCheckHandler(() => false);
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  handle("load", async () => {
    const bank = retireMilitaryChapters({
      bank: await read(path.join(seed(), "questions.json"), { courses: [] }),
    }).bank;
    for (const filename of ["marxism.json", "xigai.json"]) {
      const extra = await read(path.join(data(), filename), { courses: [] });
      const courses = extra.courses || (extra.chapters ? [extra] : []);
      bank.courses.push(
        ...courses.filter(
          (course: any) =>
            !bank.courses.some(
              (existing: any) => existing.name === course.name,
            ),
        ),
      );
    }
    const legacy = retireMilitaryChapters({
      notes: await read(path.join(seed(), "question_notes.json"), {}),
      wrong: await read(path.join(seed(), "wrong_records.json"), {}),
      progress: await read(path.join(seed(), "test_progress.json"), null),
    });
    const loaded = await store().load();
    const recovered = loaded.recovered;
    const state = retireMilitaryChapters(
      mergeBundledContent(loaded.state, bank),
    );
    const outlines = await read(path.join(seed(), "knowledge_outlines.json"), {
      courses: [],
    });
    for (const filename of ["marxism-knowledge.json", "xigai-knowledge.json"]) {
      const addedOutlines = await read(path.join(data(), filename), {
        courses: [],
      });
      for (const course of addedOutlines.courses || []) {
        if (
          !outlines.courses.some(
            (existing: any) => existing.name === course.name,
          )
        )
          outlines.courses.push(course);
      }
    }
    for (const course of outlines.courses) {
      if (course.name === "军事理论")
        course.chapters = course.chapters.filter(
          (chapter: any) => !retiredMilitaryChapters.includes(chapter.name),
        );
    }
    const catalog = [];
    for (const filename of ["source-catalog.json", "xigai-catalog.json"]) {
      const contents = await read(path.join(data(), filename), []);
      catalog.push(
        ...(Array.isArray(contents) ? contents : contents.sources || []),
      );
    }
    return {
      catalog,
      bank,
      outlines,
      ...legacy,
      settings: {},
      favorites: [],
      history: [],
      ...state,
      legacy,
      state,
      recovered,
    };
  });
  handle("save", (_event, state) => {
    writing = writing.catch(() => {}).then(() => store().save(state));
    return writing.then(() => true);
  });
  handle("import-json", async () => {
    const result = await dialog.showOpenDialog(window, {
      properties: ["openFile"],
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    return result.canceled ? null : read(result.filePaths[0]);
  });
  handle("export-json", (_event, request, name) =>
    saveJson(name ? request : request.data, name || request.name),
  );
  handle("backup", async () => {
    await writing;
    return saveJson(await read(stateFile(), {}), "StudyDesk-backup.json");
  });
  handle("restore", async () => {
    const result = await dialog.showOpenDialog(window, {
      properties: ["openFile"],
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (result.canceled) return null;
    const state = retireMilitaryChapters(await read(result.filePaths[0]));
    validateState(state);
    writing = writing.catch(() => {}).then(() => store().save(state));
    await writing;
    return state;
  });
  handle("pick-image", async () => {
    const result = await dialog.showOpenDialog(window, {
      properties: ["openFile"],
      filters: [
        { name: "图片", extensions: ["png", "jpg", "jpeg", "webp", "gif"] },
      ],
    });
    if (result.canceled) return null;
    const file = result.filePaths[0];
    const bytes = await fs.readFile(file);
    if (bytes.length > 12 * 1024 * 1024) throw Error("图片应小于 12 MB");
    const ext = path.extname(file).slice(1).replace("jpg", "jpeg");
    return {
      name: path.basename(file),
      dataUrl: "data:image/" + ext + ";base64," + bytes.toString("base64"),
    };
  });
  handle("export-outline", async (_event, name: string) => {
    const folder = path.join(seed(), "outlines");
    const entries = await fs.readdir(folder);
    const filename =
      entries.find((n) => n === path.basename(name)) ||
      entries.find((n) => n.startsWith(name.split("_")[0]));
    if (!filename) throw Error("此课程尚无可下载的 Word 提纲");
    const target = await dialog.showSaveDialog(window, {
      defaultPath: filename,
    });
    if (target.canceled || !target.filePath) return false;
    await fs.copyFile(path.join(folder, filename), target.filePath);
    return true;
  });
  handle("ai", (_event, request) => explain(request));
  handle("cancel-ai", (_event, id: string) => cancelAI(id));
  handle("open-source", async (_event, relative: string, _page: number) => {
    const base = path.resolve(data(), "sources");
    const target = path.resolve(data(), relative);
    if (
      !target.startsWith(base + path.sep) ||
      path.extname(target).toLowerCase() !== ".pdf"
    )
      throw Error("资料路径无效");
    await fs.access(target);
    const error = await shell.openPath(target);
    if (error) throw Error(error);
    return true;
  });
  handle("open-study-resource", async (_event, resource: string) => {
    const resources: Record<string, string> = {
      "marxism-outline": "《马原》划重点 (2).pdf",
      "xigai-outline": "xigai-2026.pdf",
    };
    if (typeof resource !== "string" || !Object.hasOwn(resources, resource))
      throw Error("学习资料无效");
    const target = app.isPackaged
      ? path.join(process.resourcesPath, "study-plan", resources[resource])
      : path.resolve(__dirname, "../study-plan", resources[resource]);
    const error = await shell.openPath(target);
    if (error) throw Error(error);
    return true;
  });
  handle("info", () => ({
    version: app.getVersion(),
    dataPath: app.getPath("userData"),
    platform: process.platform,
  }));
  window.removeMenu();
  window.loadFile(path.join(__dirname, "../dist/index.html"));
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") writing.finally(() => app.quit());
});
