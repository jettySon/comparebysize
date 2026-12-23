import test from "node:test";
import assert from "node:assert/strict";
import { encode, initial } from "../app/model";
import { defaultDesk, deskQuery } from "../app/desk-model";
import { standard } from "../app/studio-model";
import {
  applyImport,
  exportText,
  parseBackup,
  planImport,
  snapshot,
  keys,
  type Libraries,
} from "../app/transfer-model";

const tv = {
  name: "침실 📺",
  query: encode({ ...initial, studio: standard(75, 2800) }),
};
const desk = {
  name: "Study",
  query: deskQuery({
    ...defaultDesk,
    view: "seated",
    right: { ...defaultDesk.right, portrait: true },
  }),
};
const data = { tv: [tv], desk: [desk] };
function storage(values: Record<string, string> = {}) {
  return {
    getItem(k: string) {
      return values[k] ?? null;
    },
    setItem(k: string, v: string) {
      values[k] = v;
    },
    removeItem(k: string) {
      delete values[k];
    },
  } as Storage;
}
const backup = (input: Libraries) => parseBackup(exportText(input))!;

test("backup supports legacy values and exports only named settings", () => {
  const current = snapshot(
    storage({
      [keys.tv]: tv.query,
      [keys.desk]: desk.query,
      unrelated: "private",
    }),
  );
  assert.equal(current.lists.tv[0].name, "65″ vs 75″");
  assert.equal(current.lists.desk[0].name, "27″ + 27″ vertical");
  const withExtra = { ...tv, photo: "private", calibration: { eyeMM: 400 } };
  const text = exportText({ tv: [withExtra], desk: [] });
  assert.doesNotMatch(text, /private|calibration|photo/);
  assert.equal(parseBackup(text)?.tv[0].name, tv.name);
  assert.equal(planImport(current, backup(current.lists))?.skipped, 2);
});

test("invalid format, unsupported version, invalid fields or one malformed entry reject the entire file", () => {
  const valid = JSON.parse(exportText(data));
  for (const text of ["[", "null", "{}", "", JSON.stringify(data)])
    assert.equal(parseBackup(text), null);
  for (const patch of [
    { format: "Other" },
    { version: 2 },
    { tv: [], desk: [] },
    { desk: {} },
    { tv: [null] },
    { tv: [tv, tv] },
    { extra: "private" },
    { tv: [desk] },
    { desk: [tv] },
    { desk: [{ ...desk, name: " ".repeat(10) }] },
    { tv: [{ ...tv, name: "x".repeat(61) }] },
    { desk: [{ ...desk, query: desk.query + "&photo=private" }] },
    { tv: [{ ...tv, query: tv.query + "&wall=123" }] },
    { tv: [{ ...tv, query: tv.query.replace("camera=sofa", "camera=oops") }] },
    { tv: [{ ...tv, marks: [] }] },
    {
      desk: [
        { ...desk, query: desk.query.replace("l_angle=15", "l_angle=89") },
      ],
    },
  ])
    assert.equal(parseBackup(JSON.stringify({ ...valid, ...patch })), null);
});

test("merge keeps originals, reserves incoming names, shortens long names safely and skips repeat imports", () => {
  const long = "x".repeat(55) + "🖥abc";
  const existing = ["Office", long].map((name) => ({
    name,
    query: encode(initial),
  }));
  const dest = storage({ [keys.tv]: JSON.stringify(existing) });
  const file = backup({
    tv: ["office", "office (2)", long].map((name) => ({ ...tv, name })),
    desk: [desk],
  });
  const plan = planImport(snapshot(dest), file)!;
  assert.equal(plan.renamed, 2);
  assert.deepEqual(
    plan.added.tv.map((e) => e.name),
    ["office (3)", "office (2)", "x".repeat(55) + " (2)"],
  );
  assert.ok(applyImport(dest, plan));
  const after = snapshot(dest);
  assert.deepEqual(after.lists.tv.slice(-2), existing);
  assert.equal(planImport(after, file)?.skipped, 4);
});

test("conflicting edits, damaged local data and quota errors do not erase saves", () => {
  const file = backup(data);
  assert.equal(planImport(snapshot(storage({ [keys.tv]: "bad" })), file), null);
  const dest = storage({ [keys.desk]: deskQuery(defaultDesk) });
  const plan = planImport(snapshot(dest), file)!;
  dest.setItem(keys.tv, encode(initial));
  assert.equal(applyImport(dest, plan), false);
  const current = snapshot(dest);
  const write = dest.setItem.bind(dest);
  dest.setItem = (key, value) => {
    if (key === keys.desk) throw new Error("quota");
    write(key, value);
  };
  assert.throws(() => applyImport(dest, planImport(current, file)!), /quota/);
  assert.deepEqual(snapshot(dest), current);
});
