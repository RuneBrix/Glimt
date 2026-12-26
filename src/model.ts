import { z } from "zod";
export function checkMedia(path: string, b: Uint8Array) {
  const s = String.fromCharCode(...b.subarray(0, 12));
  const types: Record<string, boolean> = {
    jpg: s.startsWith("\xff\xd8\xff"),
    png: s.startsWith("\x89PNG\r\n\x1a\n"),
    webp: s.startsWith("RIFF") && s.endsWith("WEBP"),
    wav: s.startsWith("RIFF") && s.endsWith("WAVE"),
    mp3: s.startsWith("ID3") || (b[0] === 255 && (b[1] & 224) === 224),
    mp4: s.slice(4, 8) === "ftyp",
    webm: s.startsWith("\x1a\x45\xdf\xa3"),
  };
  const ext = path.split(".").pop()!;
  if (!types[ext === "jpeg" ? "jpg" : ext] || b.length < 12)
    throw Error("Mediefilens indhold passer ikke til filtypen.");
}
export const extensions = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "mp3",
  "wav",
  "mp4",
  "webm",
];
export const link = z
  .url({ protocol: /^https$/ })
  .max(2048)
  .refine(
    (s) =>
      s.startsWith("https://") && !new URL(s).username && !new URL(s).password,
  );
const text = z.string().max(8000);
const side = z.object({
  text,
  media: z
    .union([
      link,
      z
        .string()
        .regex(
          /^assets\/(images|audio|video)\/[a-f0-9-]{36}\.(jpg|jpeg|png|webp|mp3|wav|mp4|webm)$/,
        ),
    ])
    .optional(),
});
const cell = z.object({
  points: z.int().min(1).max(99999),
  question: side,
  answer: side,
  note: text,
});
export const schema = z.object({
  version: z.literal(1),
  id: z.uuid(),
  created: z.iso.datetime(),
  modified: z.iso.datetime(),
  title: text.max(150),
  author: text,
  description: text,
  categories: z
    .array(z.object({ name: text.max(100), cells: z.array(cell).length(5) }))
    .min(1)
    .max(30),
});
export type Quiz = z.infer<typeof schema>;
export type Side = z.infer<typeof side>;
export type Assets = Record<string, Uint8Array>;
export const now = () => new Date().toISOString();
export const category = (name: string) => ({
  name,
  cells: [100, 200, 300, 400, 500].map((points) => ({
    points,
    question: { text: "" } as Side,
    answer: { text: "" } as Side,
    note: "",
  })),
});
export const fresh = (): Quiz => ({
  id: crypto.randomUUID(),
  version: 1,
  title: "",
  author: "",
  description: "",
  created: now(),
  modified: now(),
  categories: Array.from({ length: 5 }, (_, i) =>
    category("Kategori " + (i + 1)),
  ),
});
export function remove(q: Quiz, i: number) {
  if (q.categories.length > 1) q.categories.splice(i, 1);
}
export const ready = (c: z.infer<typeof cell>) =>
  [c.question, c.answer].every((s) => s.media || s.text.trim());
export const valid = (q: Quiz) =>
  !!q.title.trim() &&
  q.categories.every((c) => c.name.trim() && c.cells.every(ready));
export function assetsFor(q: Quiz, a: Assets) {
  const result: Assets = {};
  for (const c of q.categories)
    for (const f of c.cells)
      for (const { media } of [f.question, f.answer])
        if (media?.startsWith("assets/")) {
          if (!a[media]) throw Error("Quizzen mangler en mediefil.");
          result[media] = a[media];
        }
  return result;
}
export const settings = z.object({
  volume: z.number().min(0).max(1),
  timer: z.boolean(),
  seconds: z.int().min(1).max(3600),
  motion: z.boolean(),
  full: z.boolean(),
});
export type Options = z.infer<typeof settings>;
export const defaults: Options = {
  volume: 0.7,
  timer: false,
  seconds: 30,
  motion: true,
  full: false,
};
export const state = z.object({
  names: z.array(text).min(1).max(8),
  done: z.array(z.int().nonnegative()),
  active: z.int().min(-1),
  shown: z.boolean(),
  end: z.boolean(),
  deadline: z.number(),
  history: z.array(
    z.object({
      team: z.int().min(0).max(7),
      delta: z.int().min(-999999).max(999999),
      index: z.int(),
      manual: z.boolean(),
    }),
  ),
});
export type Game = z.infer<typeof state>;
export function start(names: string[]): Game {
  return {
    names: names.map((s, i) => s.trim() || "Hold " + (i + 1)),
    done: [],
    active: -1,
    shown: false,
    end: false,
    deadline: 0,
    history: [],
  };
}
export function finish(g: Game, total: number) {
  if (g.active >= 0 && !g.done.includes(g.active)) g.done.push(g.active);
  g.active = -1;
  g.end = g.done.length === total;
}
export function score(g: Game, team: number, delta: number, manual = false) {
  g.history.push({ team, delta, index: g.active, manual });
}
export function undo(g: Game) {
  g.history.pop();
}
export function ranking(g: Game) {
  return g.names
    .map((name, i) => ({
      name,
      i,
      total: g.history.reduce((n, h) => (h.team === i ? n + h.delta : n), 0),
    }))
    .sort((a, b) => b.total - a.total);
}
export type Entry = {
  file: string;
  title: string;
  count: number;
  modified: string;
  error?: boolean;
};
export type Pack = { q: Quiz; a: Assets; file?: string; g?: Game };
