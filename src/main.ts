import {
  app,
  screen,
  BrowserWindow,
  dialog,
  ipcMain,
  shell,
  session,
} from "electron";
import { join, basename } from "node:path";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  lstatSync,
} from "node:fs";
import { z } from "zod";
import { settings, defaults, state, link, valid, Entry, schema } from "./model";
import { atomic, encode, read } from "./archive";
import { demo } from "./demo";
if (!app.requestSingleInstanceLock()) app.quit();
else
  app.whenReady().then(() => {
    const root = app.getPath("userData"),
      config = join(root, "config.json"),
      game = join(root, "game.json");
    let folder = join(root, "Quizzer"),
      prefs = defaults,
      dirty = false;
    try {
      const data = JSON.parse(readFileSync(config, "utf8"));
      prefs = settings.parse(data.prefs);
      folder = z.string().parse(data.folder);
    } catch {}
    const persist = () => atomic(config, JSON.stringify({ folder, prefs }));
    if (!existsSync(config)) {
      mkdirSync(folder, { recursive: true });
      atomic(join(folder, "Fredagsmix.quizpack"), encode({ q: demo(), a: {} }));
      persist();
    }
    const win = new BrowserWindow({
      width: 1340,
      height: 850,
      minWidth: 850,
      minHeight: 620,
      backgroundColor: "#10142d",
      autoHideMenuBar: true,
      fullscreen: prefs.full,
      webPreferences: {
        preload: join(__dirname, "preload.js"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    app.on("second-instance", () => {
      win.restore();
      win.focus();
    });
    session.defaultSession.setPermissionRequestHandler((_w, _p, cb) =>
      cb(false),
    );
    win.webContents.on("before-input-event", (event, input) => {
      if (
        input.key === "F5" ||
        ((input.control || input.meta) && input.key.toLowerCase() === "r")
      )
        event.preventDefault();
    });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.on("close", (e) => {
      if (dirty) {
        e.preventDefault();
        const dialogChoice = dialog.showMessageBoxSync(win, {
          message: "Gem en kladde og luk?",
          buttons: [
            "Bliv",
            "Gem kladde og luk",
            "Luk uden at gemme de seneste ændringer",
          ],
          cancelId: 0,
        });
        if (dialogChoice === 1) win.webContents.send("close-draft");
        else if (dialogChoice === 2) win.destroy();
      }
    });
    ipcMain.on("dirty", (e, v) => {
      if (e.senderFrame === win.webContents.mainFrame) dirty = !!v;
    });
    const filters = [{ name: "Glimt", extensions: ["quizpack"] }];
    function local(file: string) {
      if (
        typeof file !== "string" ||
        basename(file) !== file ||
        /[\\/:]/.test(file) ||
        !file.toLowerCase().endsWith(".quizpack")
      )
        throw Error();
      const p = join(folder, file);
      if (existsSync(p) && !lstatSync(p).isFile()) throw Error();
      return p;
    }
    const snapshot = (id: string) => join(root, z.uuid().parse(id) + ".game");
    const saved = () => {
      const { id, g } = JSON.parse(readFileSync(game, "utf8"));
      return { id: z.uuid().parse(id), g: state.parse(g) };
    };
    function update(id: string, value: unknown) {
      const g = state.parse(value);
      atomic(game, JSON.stringify({ id, g }));
    }
    ipcMain.handle("glimt", async (e, op, v) => {
      if (!e.senderFrame || e.senderFrame !== win.webContents.mainFrame)
        throw Error();
      try {
        switch (op) {
          case "display": {
            const displays = screen.getAllDisplays();
            const current = screen.getDisplayMatching(win.getBounds());
            const idx = dialog.showMessageBoxSync(win, {
              title: "Vis på skærm",
              message: "Flyt Glimt til en udvidet skærm",
              detail:
                "Tilslut via HDMI eller vælg Skærmdublering i Kontrolcenter på Mac og udvid med AirPlay. Ved dublering vises samme billede automatisk.\n\nChromecast: Åbn Cast i Chrome, vælg Kilder → Cast skærm og vælg dit TV. Hele skrivebordet deles. Lyd kan blive på computeren.",
              buttons: [
                ...displays.map(
                  (d, i) =>
                    (d.id === current.id ? "✓ " : "") +
                    (d.label || "Skærm " + (i + 1)),
                ),
                "Luk",
              ],
              cancelId: displays.length,
            });
            const target = displays[idx];
            if (!target || target.id === current.id) return;
            const move = () => {
              if (win.isDestroyed()) return;
              if (win.isMaximized()) win.unmaximize();
              win.setBounds(target.workArea);
              win.focus();
              if (prefs.full) win.setFullScreen(true);
            };
            if (win.isFullScreen()) {
              win.once("leave-full-screen", move);
              win.setFullScreen(false);
            } else move();
            return;
          }
          case "close":
            dirty = false;
            setImmediate(() => win.close());
            return;
          case "list": {
            const entries: Entry[] = [];
            if (existsSync(folder))
              for (const file of readdirSync(folder).filter((f) =>
                /\.quizpack$/i.test(f),
              )) {
                try {
                  const { q } = read(local(file));
                  entries.push({
                    file,
                    title: q.title || "Uden titel",
                    modified: q.modified,
                    count: q.categories.length,
                  });
                } catch {
                  entries.push({
                    file,
                    title: file,
                    modified: "",
                    count: 0,
                    error: true,
                  });
                }
              }
            let resume = false;
            try {
              const { id, g } = saved();
              resume = !g.end && existsSync(snapshot(id));
            } catch {}
            return { entries, folder, prefs, resume };
          }
          case "options":
            prefs = settings.parse(v);
            persist();
            if (win.isFullScreen() !== prefs.full)
              win.setFullScreen(prefs.full);
            return;
          case "folder": {
            const err = await shell.openPath(folder);
            if (err) throw Error();
            return;
          }
          case "choose": {
            const r = await dialog.showOpenDialog(win, {
              properties: ["openDirectory", "createDirectory"],
            });
            if (!r.canceled) {
              folder = r.filePaths[0];
              persist();
            }
            return;
          }
          case "external": {
            const url = link.parse(v);
            if (
              dialog.showMessageBoxSync(win, {
                message: "Åbn i browser?",
                detail: url,
                buttons: ["Annuller", "Åbn"],
                cancelId: 0,
              }) === 1
            )
              await shell.openExternal(url);
            return;
          }
          case "open": {
            if (v) return { ...read(local(v)), file: v };
            const r = await dialog.showOpenDialog(win, {
              filters,
              properties: ["openFile"],
            });
            if (!r.canceled) return read(r.filePaths[0]);
            return;
          }
          case "trash":
            return await shell.trashItem(local(v));
          case "save":
          case "draft":
          case "export": {
            const q = schema.parse(v.q),
              data = encode(v);
            if (op === "export") {
              const r = await dialog.showSaveDialog(win, {
                filters,
                defaultPath:
                  (q.title.replace(/[^\p{L}\d _-]/gu, "") || "Quiz") +
                  ".quizpack",
              });
              if (!r.filePath) return false;
              atomic(r.filePath, data);
              return true;
            }
            if (!existsSync(folder))
              throw Error(
                "Quizmappen er utilgængelig. Vælg en mappe i Indstillinger.",
              );
            const draft = "Kladde-" + q.id + ".quizpack";
            const file =
              op === "draft"
                ? draft
                : v.file && !v.file.startsWith("Kladde-")
                  ? v.file
                  : q.id + ".quizpack";
            const path = local(file);
            if (existsSync(path) && read(path).q.id !== q.id)
              throw Error("Filnavnet er optaget. Brug Gem som.");
            atomic(path, data);
            if (
              op === "save" &&
              existsSync(local(draft)) &&
              read(local(draft)).q.id === q.id
            )
              rmSync(local(draft));
            return file;
          }
          case "begin": {
            if (!valid(schema.parse(v.q))) throw Error();
            let old;
            try {
              old = saved().id;
            } catch {}
            const id = crypto.randomUUID();
            atomic(snapshot(id), encode(v));
            update(id, v.g);
            if (old) rmSync(snapshot(old), { force: true });
            return;
          }
          case "update":
            return update(saved().id, v);
          case "resume": {
            const { id, g } = saved(),
              p = read(snapshot(id));
            if (
              g.active >= p.q.categories.length * 5 ||
              g.history.some((h) => h.team >= g.names.length)
            )
              throw Error();
            return { ...p, g };
          }
        }
      } catch (err) {
        throw Error(
          err instanceof Error &&
            /^(Quiz|Medie|Denne|Filnavnet|Ugyldig|Filen )/.test(err.message)
            ? err.message
            : "Handlingen mislykkedes. Kontrollér filformat, mappe og skriveadgang.",
        );
      }
    });
    win.loadFile(join(__dirname, "../dist/index.html"));
  });
app.on("window-all-closed", () => app.quit());
