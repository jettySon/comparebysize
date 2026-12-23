import test from "node:test";
import assert from "node:assert/strict";
import { encode, initial } from "../app/model";
import { standard } from "../app/studio-model";
import { defaultDesk, deskQuery, readSavedDesk } from "../app/desk-model";
import {
  readLibrary,
  readSavedTV,
  sameName,
  suggestName,
} from "../app/saved-model";

const query = encode({ ...initial, studio: standard(75, 2800) });
const tv = (raw: string | null) => readLibrary(raw, readSavedTV, () => "TV");

test("legacy TV and desk saves retain their original query and cannot cross libraries", () => {
  const desk = deskQuery({ ...defaultDesk, view: "overview", orbit: -45 });
  assert.deepEqual(tv(query), {
    entries: [{ name: "TV", query }],
    damaged: false,
  });
  assert.deepEqual(
    readLibrary(desk, readSavedDesk, () => "Pair"),
    { entries: [{ name: "Pair", query: desk }], damaged: false },
  );
  assert.ok(tv(desk).damaged);
  assert.ok(readLibrary(query, readSavedDesk, () => "Pair").damaged);
  assert.deepEqual(tv(null), { entries: [], damaged: false });
});

test("damaged rows and invalid queries cannot replace other comparisons", () => {
  const good = { name: "Kitchen", query };
  for (const raw of [
    "",
    "[",
    "sizes=55,65",
    query + "&photo=1",
    query + "&unit=in",
  ])
    assert.ok(tv(raw).damaged);
  assert.deepEqual(
    tv(
      JSON.stringify([
        null,
        2,
        {},
        { name: " ", query },
        good,
        { name: "kitchen", query },
        { name: "x".repeat(61), query },
        { name: "wrong", query: "bad" },
      ]),
    ),
    { entries: [good], damaged: true },
  );
});

test("fallback names avoid collisions, including equivalent Unicode names", () => {
  assert.ok(sameName("Café", "CAFE\u0301"));
  assert.equal(
    suggestName("TV", [
      { name: "tv", query },
      { name: "TV (2)", query },
    ]),
    "TV (3)",
  );
});
