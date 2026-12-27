import React, { useEffect, useReducer, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Plus,
  Play,
  PenLine,
  FolderOpen,
  Settings,
  ArrowLeft,
  ArrowRight,
  Copy,
  Trash2,
  Check,
  Save,
  Download,
  Maximize,
  Monitor,
  History,
  Undo2,
  ArrowUpRight,
  Search,
  Timer,
  Trophy,
  Pause,
  LibraryBig,
} from "lucide-react";
import {
  fresh,
  category,
  remove,
  ready,
  valid,
  assetsFor,
  Pack,
  Game,
  Options,
  defaults,
  Entry,
  now,
  start,
  score,
  undo,
  finish,
  ranking,
} from "./model";
import { SideEditor, Media } from "./media";
import "./style.css";
const api = window.glimt;
const da = {
  home: "Hovedmenu",
  new: "Opret ny quiz",
  play: "Spil en quiz",
  edit: "Rediger eksisterende quiz",
  import: "Importer quiz",
  prefs: "Indstillinger",
  answer: "Vis svar",
  finish: "Afslut spørgsmål",
};
type Page = "home" | "library" | "editor" | "setup" | "play" | "prefs";
const colors = [
  "#66e4ce",
  "#ff97b2",
  "#ffcf59",
  "#94bfff",
  "#c8a4ff",
  "#fea772",
  "#bcf88a",
  "#f7a7f5",
];
function Countdown({ end }: { end: number }) {
  const [, tick] = useReducer((x) => x + 1, 0);
  useEffect(() => {
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, []);
  return (
    <b className="gold">
      <Timer /> {Math.max(0, Math.ceil((end - Date.now()) / 1000))} s
    </b>
  );
}
function App() {
  const [, draw] = useReducer((x) => x + 1, 0);
  const [page, go] = useState<Page>("home"),
    [library, setLibrary] = useState<{
      entries: Entry[];
      folder: string;
      resume: boolean;
    }>({ entries: [], folder: "", resume: false });
  const [prefs, setPrefs] = useState(defaults),
    [pack, load] = useState<Pack>(() => ({ q: fresh(), a: {} })),
    [dirty, mark] = useState(false),
    [selected, select] = useState(-1),
    [preview, test] = useState(false),
    [answer, reveal] = useState(false),
    [names, teams] = useState(["", "", ""]),
    [history, log] = useState(false),
    [query, search] = useState(""),
    [sort, order] = useState("date"),
    [editMode, mode] = useState(false),
    [notice, say] = useState("");
  const { q, a } = pack,
    g = pack.g!,
    cats = q.categories,
    total = cats.length * 5,
    playing = page === "play",
    editing = page === "editor";
  const index = playing ? g.active : selected,
    cat = cats[Math.floor(index / 5)],
    cell = cat?.cells[index % 5],
    shown = playing ? g.shown : answer;
  async function refresh() {
    const l = await api.list();
    setLibrary(l);
    setPrefs(l.prefs);
  }
  useEffect(() => {
    refresh();
    const error = (e: PromiseRejectionEvent) => {
      e.preventDefault();
      alert(String(e.reason.message || e.reason).replace(/^.*Error: /, ""));
    };
    window.addEventListener("unhandledrejection", error);
    return () => window.removeEventListener("unhandledrejection", error);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => say(""), 2600);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    if (page === "library") {
      refresh();
      window.addEventListener("focus", refresh);
      return () => window.removeEventListener("focus", refresh);
    }
  }, [page]);
  function option(o: Partial<Options>) {
    const p = { ...prefs, ...o };
    setPrefs(p);
    api.options(p);
  }
  function change() {
    q.modified = now();
    const used = assetsFor(q, a);
    for (const path of Object.keys(a)) if (!used[path]) delete a[path];
    mark(true);
    api.dirty(true);
    draw();
  }
  useEffect(() => {
    if (!editing || !dirty) return;
    const id = setTimeout(() => api.draft(pack), 900);
    return () => clearTimeout(id);
  }, [editing, dirty, q.modified]);
  useEffect(
    () =>
      api.onClose(async () => {
        if (editing && dirty) await api.draft(pack);
        await api.close();
      }),
    [editing, dirty, pack],
  );
  function clean() {
    api.dirty(false);
    mark(false);
  }
  async function leave(dest: Page = "home") {
    if (editing && dirty) {
      if (
        !confirm("Forlad editoren med ugemte ændringer? Der gemmes en kladde.")
      )
        return;
      await api.draft(pack);
    }
    clean();
    select(-1);
    test(false);
    log(false);
    go(dest);
    refresh();
  }
  function edit(p: Pack) {
    load(p);
    go("editor");
    select(-1);
    test(false);
    clean();
  }
  function clone(p: Pack, title: string): Pack {
    return {
      q: {
        ...structuredClone(p.q),
        id: crypto.randomUUID(),
        title: title.slice(0, 150),
        created: now(),
        modified: now(),
      },
      a: p.a,
    };
  }
  async function save(as = false) {
    const modified = q.modified;
    let p = pack;
    if (as) {
      const s = prompt("Navn på kopien", q.title + " – kopi");
      if (!s?.trim()) return;
      p = clone(pack, s);
    }
    p.file = await api.save(p);
    if (modified !== q.modified) return;
    load(p);
    clean();
    say("Quiz gemt");
    refresh();
  }
  async function exportQuiz(p: Pack) {
    if (await api.export(p)) say("Quiz eksporteret");
  }
  async function importQuiz() {
    const p = await api.open();
    if (p) {
      const copy = clone(p, p.q.title);
      copy.file = await api.save(copy);
      edit(copy);
      say("Importeret i biblioteket");
    }
  }
  function browse(edit = false) {
    mode(edit);
    search("");
    go("library");
  }
  async function open(file?: string, editor = false) {
    const p = await api.open(file);
    if (!p) return;
    if (editor) return edit(p);
    if (!valid(p.q))
      return alert(
        "Udfyld titel, kategorinavne, spørgsmål og svar i editoren først.",
      );
    teams(["", "", ""]);
    load(p);
    go("setup");
  }
  async function begin(n: string[]) {
    if (!playing && library.resume && !confirm("Erstat det igangværende spil?"))
      return;
    const p = { ...pack, g: start(n) };
    await api.begin(p);
    load(p);
    log(false);
    go("play");
  }
  function update() {
    draw();
    api.update(g);
  }
  function back() {
    if (playing) {
      g.active = -1;
      update();
    } else {
      select(-1);
      test(false);
    }
  }
  function show() {
    if (playing) {
      g.shown = true;
      update();
    } else reveal(true);
  }
  function pick(i: number) {
    if (playing) {
      g.active = i;
      g.shown = false;
      g.deadline = prefs.timer ? Date.now() + prefs.seconds * 1000 : 0;
      update();
    } else {
      select(i);
      reveal(false);
    }
  }
  function points(i: number, n: number, manual = false) {
    score(g, i, n, manual);
    say(g.names[i] + "  " + (n > 0 ? "+" : "") + n);
    update();
  }
  function revert() {
    undo(g);
    update();
    say("Pointændring fortrudt");
  }
  function full() {
    option({ full: !prefs.full });
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const cmd = e.metaKey || e.ctrlKey;
      if (cmd && editing && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
        return;
      }
      if (e.key === "F11") {
        e.preventDefault();
        full();
        return;
      }
      if (
        (e.target as HTMLElement).matches("input,textarea,select,video,audio")
      )
        return;
      if (e.key === "Escape") {
        if (playing && g.end) return prefs.full ? full() : undefined;
        if (history) log(false);
        else if (cell) back();
        else if (prefs.full) full();
      }
      if (playing && !g.end && !history) {
        if (cmd && e.key.toLowerCase() === "z") {
          e.preventDefault();
          revert();
        }
        if (e.code === "Space" && cell && !shown) {
          e.preventDefault();
          show();
        }
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const options = (
    <div className="options">
      <label>
        <input
          type="checkbox"
          checked={prefs.timer}
          onChange={() => option({ timer: !prefs.timer })}
        />{" "}
        Nedtælling
      </label>
      {prefs.timer && (
        <label>
          Sekunder{" "}
          <input
            type="number"
            min="1"
            max="3600"
            value={prefs.seconds}
            onChange={(e) =>
              option({
                seconds: Math.max(
                  1,
                  Math.min(3600, Math.round(+e.target.value)),
                ),
              })
            }
          />
        </label>
      )}
      <label>
        Lydstyrke{" "}
        <input
          type="range"
          min="0"
          max="100"
          value={prefs.volume * 100}
          onChange={(e) => option({ volume: +e.target.value / 100 })}
        />{" "}
        {Math.round(prefs.volume * 100)}%
      </label>
      <label>
        <input
          type="checkbox"
          checked={prefs.motion}
          onChange={() => option({ motion: !prefs.motion })}
        />{" "}
        Animationer
      </label>
      <label>
        <input type="checkbox" checked={prefs.full} onChange={full} /> Fuldskærm
      </label>
    </div>
  );
  const entries = library.entries
    .filter((e) => e.title.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) =>
      sort === "date"
        ? b.modified.localeCompare(a.modified)
        : a.title.localeCompare(b.title, "da"),
    );
  const board = (
    <div
      className="board"
      style={{
        gridTemplateColumns: "repeat(" + cats.length + ",minmax(145px,1fr))",
      }}
    >
      {cats.map((c, i) => (
        <div className="column" key={i}>
          {editing && !preview ? (
            <div>
              <input
                aria-label="Kategori"
                value={c.name}
                maxLength={100}
                onChange={(e) => {
                  c.name = e.target.value;
                  change();
                }}
              />
              <div className="tools">
                <button
                  title="Flyt til venstre"
                  disabled={!i}
                  onClick={() => {
                    cats.splice(i - 1, 0, ...cats.splice(i, 1));
                    change();
                  }}
                >
                  <ArrowLeft />
                </button>
                <button
                  title="Dupliker kategori"
                  disabled={cats.length >= 30}
                  onClick={() => {
                    cats.splice(i + 1, 0, structuredClone(c));
                    change();
                  }}
                >
                  <Copy />
                </button>
                <button
                  title="Fjern kategori"
                  disabled={cats.length === 1}
                  onClick={() => {
                    if (confirm("Fjern kategorien med alle spørgsmål?")) {
                      remove(q, i);
                      change();
                    }
                  }}
                >
                  <Trash2 />
                </button>
                <button
                  title="Flyt til højre"
                  disabled={i === cats.length - 1}
                  onClick={() => {
                    cats.splice(i + 1, 0, ...cats.splice(i, 1));
                    change();
                  }}
                >
                  <ArrowRight />
                </button>
              </div>
            </div>
          ) : (
            <h3>{c.name}</h3>
          )}
          {c.cells.map((f, j) => {
            const k = i * 5 + j,
              done = playing && g.done.includes(k);
            return (
              <button
                key={j}
                className="tile"
                data-done={done}
                title={done ? "Åbn igen" : undefined}
                onClick={() => pick(k)}
              >
                {done && <Check />} {f.points}
                {editing && !preview && (
                  <small className={ready(f) ? "mint" : ""}>
                    {ready(f) ? "✓ Klar" : "+ Udfyld"}
                  </small>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
  const stage = cell && (
    <div className="stage" key={index + "-" + shown}>
      <div className="row center">
        <b>
          {cat.name} · {cell.points} point
        </b>
        {playing && !!g.deadline && !shown && <Countdown end={g.deadline} />}
      </div>
      <div className="presentation">
        <small>{shown ? "SVAR" : "SPØRGSMÅL"}</small>
        <h1>{(shown ? cell.answer : cell.question).text}</h1>
        <Media
          side={shown ? cell.answer : cell.question}
          a={a}
          volume={prefs.volume}
        />
        {shown && cell.note && <p>{cell.note}</p>}
      </div>
      <div className="row center">
        <button onClick={back}>Tilbage til pladen</button>
        {!shown && (
          <button className="primary" onClick={show}>
            {da.answer}
          </button>
        )}
        {playing && (
          <button
            className={shown ? "primary" : ""}
            onClick={() => {
              finish(g, total);
              update();
            }}
          >
            {da.finish}
          </button>
        )}
      </div>
    </div>
  );
  const [correction, setCorrection] = useState<number | null>(null);
  const step = cell?.points ?? 100;
  const ranks = playing ? ranking(g) : [];
  return (
    <main
      className={(prefs.motion ? "" : "still ") + (playing ? "playing" : "")}
    >
      {!playing && (
        <header>
          <div className="brand">
            <i>✦</i> Glimt
          </div>
          {page !== "home" && (
            <button onClick={() => leave()}>
              <ArrowLeft /> {da.home}
            </button>
          )}
          <span className="grow" />
          {page === "home" && (
            <button onClick={() => go("prefs")}>
              <Settings /> {da.prefs}
            </button>
          )}
          <button title="Fuldskærm · F11" onClick={full}>
            <Maximize />
          </button>
        </header>
      )}
      {page === "home" && (
        <div className="home">
          <div className="hero">
            <div>
              <small>✦ &nbsp; GLIMT QUIZSHOW</small>
              <h1>
                Klar til <em>dyst?</em>
              </h1>
              <p>Vælg en quiz, saml holdene og lad spillet begynde.</p>
              <div className="row">
                <button className="primary big" onClick={() => browse()}>
                  <Play fill="currentColor" /> {da.play}
                </button>
                {library.resume && (
                  <button
                    className="big"
                    onClick={async () => {
                      load(await api.resume());
                      go("play");
                    }}
                  >
                    Genoptag spil
                  </button>
                )}
              </div>
            </div>
            <div className="art" aria-hidden="true">
              <div>100</div>
              <div>300</div>
              <div>500</div>
              <b>✦</b>
              <i>✦</i>
            </div>
          </div>
          <div className="actions">
            {[da.new, da.edit, da.import].map((s, i) => (
              <button
                key={s}
                onClick={
                  [
                    () => edit({ q: fresh(), a: {} }),
                    () => browse(true),
                    importQuiz,
                  ][i]
                }
              >
                {[<Plus />, <PenLine />, <Download />][i]}
                {s}
                <ArrowUpRight />
              </button>
            ))}
          </div>
          <div className="row">
            <h2>Seneste quizzer</h2>
            <span className="grow" />
            <button onClick={() => browse()}>
              Hele biblioteket <ArrowRight />
            </button>
          </div>
        </div>
      )}
      {page === "prefs" && (
        <article>
          <h1>{da.prefs}</h1>
          {options}
          <h3>Quizmappe</h3>
          <p>{library.folder}</p>
          <button
            onClick={async () => {
              await api.choose();
              refresh();
            }}
          >
            Vælg mappe
          </button>
          <p>F11 · Fuldskærm　 Esc · Tilbage　 Mellemrum · Vis svar</p>
          <p>Ctrl / Cmd + S · Gem　 Ctrl / Cmd + Z · Fortryd point</p>
        </article>
      )}
      {page === "library" && (
        <>
          <h1>{editMode ? da.edit : "Quizbibliotek"}</h1>
          <div className="row wrap">
            <Search />
            <input
              className="grow"
              placeholder="Søg efter quiz"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select value={sort} onChange={(e) => order(e.target.value)}>
              <option value="date">Senest ændret</option>
              <option value="title">Titel A–Å</option>
            </select>
            <button onClick={() => api.folder()}>
              <FolderOpen /> Mappe
            </button>
            <button onClick={importQuiz}>{da.import}</button>
            <button
              className="primary"
              onClick={() => open(undefined, editMode)}
            >
              Åbn fil
            </button>
          </div>
        </>
      )}
      {(page === "home" || page === "library") && (
        <div>
          {(page === "home"
            ? library.entries
                .slice()
                .sort((a, b) => b.modified.localeCompare(a.modified))
                .slice(0, 3)
            : entries
          ).map((e) => (
            <div className="entry row" key={e.file}>
              <LibraryBig />
              <div className="grow">
                <strong>
                  {e.file.startsWith("Kladde-") ? "Kladde · " : ""}
                  {e.title}
                </strong>
                <small>
                  {e.error
                    ? "Kan ikke læses"
                    : e.count +
                      " kategorier · " +
                      e.count * 5 +
                      " spørgsmål · " +
                      new Date(e.modified).toLocaleString("da-DK")}
                </small>
              </div>
              {!e.error && (
                <>
                  <button
                    className={editMode && page === "library" ? "" : "accent"}
                    onClick={() => open(e.file)}
                  >
                    <Play /> Spil
                  </button>
                  <button
                    className={editMode && page === "library" ? "accent" : ""}
                    onClick={() => open(e.file, true)}
                  >
                    <PenLine /> Rediger
                  </button>
                  {page === "library" && (
                    <>
                      <button
                        title="Dupliker"
                        onClick={async () => {
                          await api.save(
                            clone(
                              (await api.open(e.file))!,
                              e.title + " – kopi",
                            ),
                          );
                          refresh();
                        }}
                      >
                        <Copy />
                      </button>
                      <button
                        title="Eksporter"
                        onClick={async () =>
                          exportQuiz((await api.open(e.file))!)
                        }
                      >
                        <Download />
                      </button>
                    </>
                  )}
                </>
              )}
              {page === "library" && (
                <button
                  title="Slet"
                  onClick={async () => {
                    if (confirm("Flyt " + e.title + " til papirkurven?")) {
                      await api.trash(e.file);
                      refresh();
                    }
                  }}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          ))}
          {page === "library" && !entries.length && (
            <p>Ingen quizzer fundet.</p>
          )}
        </div>
      )}
      {editing &&
        (preview ? (
          <>
            <button
              onClick={() => {
                test(false);
                select(-1);
              }}
            >
              Afslut forhåndsvisning
            </button>
            {cell ? stage : board}
          </>
        ) : cell ? (
          <>
            <div className="row">
              <h2>
                {cat.name} · {cell.points} point
              </h2>
              <span className="grow" />
              <button
                onClick={() => {
                  reveal(false);
                  test(true);
                }}
              >
                Forhåndsvis
              </button>
              <button className="primary" onClick={back}>
                Færdig
              </button>
            </div>
            <div className="split">
              {(["question", "answer"] as const).map((s) => (
                <SideEditor
                  key={s}
                  title={s === "question" ? "Spørgsmål" : "Svar"}
                  side={cell[s]}
                  a={a}
                  volume={prefs.volume}
                  change={change}
                />
              ))}
            </div>
            <textarea
              placeholder="Forklaring til svaret (valgfri)"
              maxLength={8000}
              value={cell.note}
              onChange={(e) => {
                cell.note = e.target.value;
                change();
              }}
            />
          </>
        ) : (
          <>
            <div className="row wrap">
              <h2>Quizværksted</h2>
              <small>{dirty ? "Ugemte ændringer" : " "}</small>
              <span className="grow" />
              <button onClick={() => test(true)}>Forhåndsvis</button>
              <button onClick={() => exportQuiz(pack)}>Eksporter</button>
              <button onClick={() => save(true)}>Gem som</button>
              <button className="primary" onClick={() => save()}>
                <Save /> Gem
              </button>
            </div>
            <div className="row">
              <input
                className="grow"
                placeholder="Quizzens titel"
                maxLength={150}
                value={q.title}
                onChange={(e) => {
                  q.title = e.target.value;
                  change();
                }}
              />
              <input
                placeholder="Forfatter"
                value={q.author}
                maxLength={8000}
                onChange={(e) => {
                  q.author = e.target.value;
                  change();
                }}
              />
              <input
                placeholder="Beskrivelse"
                value={q.description}
                maxLength={8000}
                onChange={(e) => {
                  q.description = e.target.value;
                  change();
                }}
              />
            </div>
            <div className="row">
              <p>
                {cats.flatMap((c) => c.cells).filter(ready).length} af {total}{" "}
                felter klar
              </p>
              <span className="grow" />
              <button
                disabled={cats.length >= 30}
                onClick={() => {
                  cats.push(category("Kategori " + (cats.length + 1)));
                  change();
                }}
              >
                <Plus /> Kategori
              </button>
            </div>
            {board}
          </>
        ))}
      {page === "setup" && (
        <article>
          <small>SPILOPSÆTNING</small>
          <h1>{q.title}</h1>
          <p>
            {q.description} {q.author && " · " + q.author}
          </p>
          <label>
            Antal hold{" "}
            <select
              value={names.length}
              onChange={(e) =>
                teams(
                  Array.from(
                    { length: +e.target.value },
                    (_, i) => names[i] || "",
                  ),
                )
              }
            >
              {colors.map((_, i) => (
                <option key={i}>{i + 1}</option>
              ))}
            </select>
          </label>
          <div className="split">
            {names.map((s, i) => (
              <input
                key={i}
                style={{ borderLeft: "5px solid " + colors[i] }}
                placeholder={"Hold " + (i + 1)}
                value={s}
                maxLength={50}
                onChange={(e) =>
                  teams(names.map((v, j) => (i === j ? e.target.value : v)))
                }
              />
            ))}
          </div>
          {options}
          <button className="primary big" onClick={() => begin(names)}>
            <Play /> Start spillet
          </button>
        </article>
      )}
      {playing &&
        (g.end ? (
          <article className="results">
            <Trophy size={60} />
            <h1>
              {ranks
                .filter((r) => r.total === ranks[0].total)
                .map((r) => r.name)
                .join(" & ")}{" "}
              vinder!
            </h1>
            {ranks.map((r) => (
              <h2 key={r.i} style={{ color: colors[r.i] }}>
                {ranks.findIndex((t) => t.total === r.total) + 1}. {r.name} ·{" "}
                {r.total} point
              </h2>
            ))}
            <div className="row center">
              <button
                onClick={() => {
                  g.end = false;
                  g.active = -1;
                  update();
                }}
              >
                Tilbage til pladen
              </button>
              <button className="primary" onClick={() => begin(g.names)}>
                Spil igen
              </button>
              <button onClick={() => browse()}>Vælg en anden quiz</button>
              <button onClick={() => leave()}>{da.home}</button>
            </div>
          </article>
        ) : (
          <>
            <div className="row wrap">
              <strong>
                {q.title} · {g.done.length}/{total}
              </strong>
              <span className="grow" />
              <button title="Vis på skærm" onClick={() => api.display()}>
                <Monitor /> Skærm
              </button>
              <button disabled={!g.history.length} onClick={revert}>
                <Undo2 /> Fortryd
              </button>
              <button onClick={() => log(!history)}>
                <History /> Historik
              </button>
              <button onClick={() => leave()}>
                <Pause /> Pause
              </button>
              <button
                onClick={() => {
                  if (confirm("Afslut spillet og vis resultatet?")) {
                    g.end = true;
                    update();
                  }
                }}
              >
                Slut spil
              </button>
              <button onClick={full}>
                <Maximize />
              </button>
            </div>
            {history ? (
              <article>
                <button onClick={() => log(false)}>Tilbage</button>
                <h2>Pointhistorik</h2>
                {g.history
                  .slice()
                  .reverse()
                  .map((h, i) => (
                    <p key={i}>
                      {h.manual
                        ? "Korrektion"
                        : cats[Math.floor(h.index / 5)]?.name}{" "}
                      · {g.names[h.team]}　{h.delta > 0 ? "+" : ""}
                      {h.delta}
                    </p>
                  ))}
              </article>
            ) : cell ? (
              stage
            ) : (
              board
            )}
            <div
              className="scores"
              style={{
                gridTemplateColumns:
                  "repeat(" + g.names.length + ",minmax(0,1fr))",
              }}
            >
              {g.names.map((name, i) => (
                <section
                  key={i}
                  style={{ borderColor: colors[i], color: colors[i] }}
                >
                  <button
                    title="Korriger point"
                    onClick={() => {
                      setCorrection(i);
                    }}
                  >
                    {name} <PenLine size={14} />
                  </button>
                  <strong>{ranks.find((r) => r.i === i)!.total}</strong>
                  <div className="row center">
                    <button onClick={() => points(i, -step, !cell)}>
                      −{step}
                    </button>
                    <button onClick={() => points(i, step, !cell)}>
                      +{step}
                    </button>
                  </div>
                </section>
              ))}
            </div>
          </>
        ))}
      {playing && correction !== null && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => setCorrection(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              points(
                correction,
                Number(new FormData(e.currentTarget).get("delta")),
                true,
              );
              setCorrection(null);
            }}
          >
            <h3>Justér point · {g.names[correction]}</h3>
            <div className="row">
              <input
                autoFocus
                type="number"
                name="delta"
                required
                min="-999999"
                max="999999"
                placeholder="-50"
              />
              <button className="primary">Tilføj</button>
              <button type="button" onClick={() => setCorrection(null)}>
                Annuller
              </button>
            </div>
          </form>
        </dialog>
      )}
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
