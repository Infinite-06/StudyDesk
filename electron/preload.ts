import { contextBridge, ipcRenderer } from "electron";
const call = (channel: string, ...args: unknown[]) =>
  ipcRenderer.invoke(channel, ...args);
contextBridge.exposeInMainWorld("desktop", {
  load: () => call("load"),
  save: (state: unknown) => call("save", state),
  importJson: () => call("import-json"),
  exportJson: (data: unknown, name?: string) => call("export-json", data, name),
  pickImage: () => call("pick-image"),
  exportOutline: (name: string) => call("export-outline", name),
  cancelAI: (id: string) => call("cancel-ai", id),
  ai: (request: unknown) => call("ai", request),
  backup: () => call("backup"),
  restore: () => call("restore"),
  openSource: (relativePath: string, page: number) =>
    call("open-source", relativePath, page),
  getInfo: () => call("info"),
  openStudyResource: (resource: string) => call("open-study-resource", resource),
});
