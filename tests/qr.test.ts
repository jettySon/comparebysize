import { deflateSync } from "fflate";
import test from "node:test";
import assert from "node:assert/strict";
import { origin, deskPath } from "../app/catalog";
import { defaultDesk, deskQuery, readSavedDesk } from "../app/desk-model";
import { encode, initial, parse } from "../app/model";
import { standard } from "../app/studio-model";
import { qrURL, readQR } from "../app/qr-model";

const name = "작업실 📺 & # /? = +";
test("QR preserves TV settings, including a four-way comparison and studio, in the fragment", () => {
  for (const query of [
    encode({
      ...initial,
      sizes: [55, 64.5, 75, 85],
      base: 2,
      unit: "in",
      align: "Bottom",
      view: "Side by side",
    }),
    encode({
      ...initial,
      studio: {
        ...standard(75, 2800),
        seat: -340,
        finish: "Sage",
        zoom: 125,
        outline: true,
      },
    }),
  ]) {
    const url = new URL(qrURL(origin, "tv", { name, query })!);
    assert.equal(url.pathname, "/");
    assert.equal(url.search, "");
    assert.equal(readQR("desk", url.hash), null);
    const item = readQR("tv", url.hash)!;
    assert.equal(item.name, name);
    assert.deepEqual(parse(item.query), parse(query));
  }
});

test("QR preserves precise desk geometry, monitor rotation and camera defaults or overrides", () => {
  for (const query of [
    deskQuery(defaultDesk),
    deskQuery({
      ...defaultDesk,
      unit: "mm",
      width: 1678.456,
      view: "seated",
      gap: 0.0000001,
      offset: -200,
      orbit: 55,
      left: { ...defaultDesk.left, ratio: "21:9", diagonal: 34 },
      right: { ...defaultDesk.right, angle: 48, portrait: true },
    }),
  ]) {
    const url = new URL(qrURL(origin, "desk", { name, query })!);
    assert.equal(url.pathname, deskPath);
    assert.deepEqual(
      readSavedDesk(readQR("desk", url.hash)!.query),
      readSavedDesk(query),
    );
    assert.equal(readQR("tv", url.hash), null);
  }
});

test("omitted names never affect QR contents and unknown data cannot get into a QR", () => {
  const query = encode(initial);
  const clean = qrURL(origin, "tv", { name, query }, false)!;
  assert.equal(clean, qrURL(origin, "tv", { name: "Other", query }, false));
  assert.equal(readQR("tv", new URL(clean).hash)?.name, "65″ vs 75″");
  for (const bad of [
    "sizes=55,75",
    query + "&photo=data",
    query + "&wall=900",
    query + "&calibration=10",
    deskQuery(defaultDesk),
  ]) {
    assert.equal(qrURL(origin, "tv", { name, query: bad }), null);
  }
});

test("malformed versions, bad names, missing or unsafe fields cannot become saved settings", () => {
  const parts = [
    "tv",
    "Office",
    "55,65",
    "0",
    "cm",
    "Overlay",
    "Center",
    "2800",
    "1600",
    "1100",
  ];
  const make = (values: string[]) =>
    "#qr=1." +
    Buffer.from(deflateSync(Buffer.from(values.join("\n") + "\n"))).toString(
      "base64url",
    );
  assert.ok(readQR("tv", make(parts)));
  for (const hash of [
    "",
    "#qr=1.%%%",
    "#qr=1." + "X".repeat(2000),
    make(parts).replace("=1.", "=2."),
    make(parts.slice(0, -1)),
    make([...parts, "photo"]),
    make([...parts, "x".repeat(5000)]),
    make(["tv", "x".repeat(61), ...parts.slice(2)]),
    make([...parts.slice(0, -1), "NaN"]),
    make([...parts.slice(0, -1), "0"]),
  ])
    assert.equal(readQR("tv", hash), null);
});
