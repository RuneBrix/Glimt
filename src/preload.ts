import { contextBridge, ipcRenderer } from "electron";
import type { Pack, Game, Options, Entry } from "./model";
const call = <T>(action: string, value?: unknown): Promise<T> =>
  ipcRenderer.invoke("glimt", action, value);
const api = {
  display: () => call<void>("display"),
  onClose: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on("close-draft", handler);
    return () => {
      ipcRenderer.removeListener("close-draft", handler);
    };
  },
  close: () => call<void>("close"),
  list: () =>
    call<{ entries: Entry[]; folder: string; prefs: Options; resume: boolean }>(
      "list",
    ),
  open: (file?: string) => call<Pack | undefined>("open", file),
  save: (pack: Pack) => call<string>("save", pack),
  draft: (pack: Pack) => call<void>("draft", pack),
  export: (pack: Pack) => call<boolean>("export", pack),
  trash: (file: string) => call<void>("trash", file),
  folder: () => call<void>("folder"),
  choose: () => call<void>("choose"),
  options: (o: Options) => call<void>("options", o),
  external: (url: string) => call<void>("external", url),
  begin: (p: Pack) => call<void>("begin", p),
  update: (g: Game) => call<void>("update", g),
  resume: () => call<Pack>("resume"),
  dirty: (flag: boolean) => ipcRenderer.send("dirty", flag),
};
contextBridge.exposeInMainWorld("glimt", api);
declare global {
  interface Window {
    glimt: typeof api;
  }
}
