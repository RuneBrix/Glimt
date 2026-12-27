import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { zipSync } from "fflate";
import {
  category,
  fresh,
  remove,
  start,
  score,
  undo,
  ranking,
  state,
  finish,
  valid,
  checkMedia,
} from "./model";
import { atomic, encode, decode, read } from "./archive";
import { demo } from "./demo";
test("Kategorier og kladder", () => {
  const q = fresh();
  assert.equal(q.categories.length, 5);
  assert.equal(valid(q), false);
  q.categories.push(category("Sport"));
  remove(q, 0);
  assert.equal(q.categories[4].name, "Sport");
  assert.deepEqual(
    q.categories[0].cells.map((f) => f.points),
    [100, 200, 300, 400, 500],
  );
  while (q.categories.length > 1) remove(q, 0);
  remove(q, 0);
  assert.equal(q.categories.length, 1);
});
test("Quizpack kan flyttes uden de oprindelige filer", () => {
  const dir = mkdtempSync(join(tmpdir(), "glimt-"));
  try {
    const q = demo(),
      path = "assets/images/" + crypto.randomUUID() + ".png",
      png = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      );
    const f = q.categories[0].cells[0];
    f.question = { text: "", media: path };
    f.answer.media = "https://youtu.be/abcdefghijk";
    assert.ok(valid(q));
    const original = join(dir, "a.quizpack"),
      copy = join(dir, "b.quizpack");
    atomic(original, encode({ q, a: { [path]: png } }));
    atomic(copy, encode(read(original)));
    rmSync(original);
    const p = read(copy);
    assert.deepEqual(p.q, q);
    assert.deepEqual(p.a[path], png);
    const broken = readFileSync(copy);
    broken[50] ^= 1;
    assert.throws(() => decode(broken));
    assert.throws(() => encode({ q, a: {} }));
    assert.throws(() => checkMedia(path, Buffer.alloc(64)));
  } finally {
    rmSync(dir, { recursive: true });
  }
});
test("Afvis stier, ukendte versioner, komprimerede poster og aktive links", () => {
  const q = demo();
  const pack = (o: object, extra = {}, compressed = false) =>
    Buffer.from(
      zipSync(
        { "quiz.json": Buffer.from(JSON.stringify(o)), ...extra },
        { level: compressed ? 6 : 0 },
      ),
    );
  assert.throws(() => decode(pack(q, { "../test": Buffer.from("test") })));
  assert.throws(() => decode(pack({ ...q, version: 2 })));
  assert.throws(() => decode(pack(q, {}, true)));
  for (const media of [
    "file:///C:/test",
    "javascript:alert(1)",
    "assets/images/../test.png",
  ]) {
    q.categories[0].cells[0].question.media = media;
    assert.throws(() => decode(pack(q)));
  }
});
test("Manuelle point, negative værdier, korrektion og fortrydelse", () => {
  const g = start(["A", "", "C"]);
  g.active = 4;
  score(g, 1, -500);
  score(g, 0, 500);
  score(g, 1, 25, true);
  assert.equal(ranking(g)[2].total, -475);
  undo(g);
  assert.equal(ranking(g)[2].total, -500);
  assert.equal(g.done.length, 0);
  assert.equal(ranking(g)[0].name, "A");
});
test("Genoptagelse og delt sejr efter 25 felter", () => {
  const g = start(["A", "B", "C"]);
  g.active = 0;
  g.shown = true;
  score(g, 0, 100);
  score(g, 1, 100);
  const restored = state.parse(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(restored, g);
  for (let i = 0; i < 25; i++) {
    restored.active = i;
    finish(restored, 25);
    assert.equal(restored.end, i === 24);
  }
  assert.deepEqual(
    ranking(restored)
      .filter((r) => r.total === 100)
      .map((r) => r.name),
    ["A", "B"],
  );
});
test("Åbner og gemmer v1.0.0 uden tab", () => {
  const p = read("eksempler/Fredagsmix.quizpack");
  assert.deepEqual(decode(Buffer.from(encode(p))).q, p.q);
});
