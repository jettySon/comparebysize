"use client";
import Link from "next/link";
import { useRef, useState, useEffect } from "react";
import { Download, Link2, Plus, RotateCcw, X } from "lucide-react";
import { bedKey, findBed, markets } from "../bed-model";
import { heightPath } from "../catalog";
import { units } from "../model";
import { useReady } from "../use-ready";
import {
  example,
  heightQuery,
  inRange,
  objects,
  ranges,
  removePerson,
  result,
  shapes,
  type Comparison,
} from "../height-model";
import Chart, { colors, display, letter, objectName } from "./chart";

const titles = {
  none: "People only",
  tv: "TV",
  bed: "Mattress",
  sofa: "Sofa",
  door: "Door",
  custom: "Custom",
};
const hints = {
  none: "The dashed line marks the reference height.",
  tv: "The 16:9 screen rests on the baseline. Its diagonal excludes the frame and stand.",
  bed: "The mattress stands on its short edge. Compare its length with your height, not the height of a made bed.",
  sofa: "Front view. Back height starts at 95 cm as an estimate. Enter your measured height including the feet.",
  door: "Example door slab, 36 × 80 inches. The clear opening may be smaller.",
  custom: "Enter the measured front width and height of your object.",
};
function Measure({
  name,
  mm,
  unit,
  kind,
  onValue,
}: {
  name: string;
  mm: number;
  unit: Comparison["unit"];
  kind: keyof typeof ranges;
  onValue: (value: number) => void;
}) {
  const imperial = unit === "ft" && kind !== "tv";
  const tenths = Math.round((mm * 10) / units.in);
  const first = String(
    imperial
      ? Math.floor(tenths / 120)
      : kind === "tv"
        ? mm
        : +(mm / 10).toFixed(4),
  );
  const second = String((tenths % 120) / 10);
  const [draft, set] = useState<[string, string] | null>(null);
  const [a, b] = draft ?? [first, second];
  const value = imperial
    ? (+a * 12 + Number(b)) * units.in
    : Number(a) * (kind === "tv" ? 1 : 10);
  const valid =
    !draft ||
    ((imperial
      ? /^\d{1,2}$/.test(a) && /^\d{1,2}(\.\d{0,2})?$/.test(b) && +b < 12
      : /^\d{1,4}(\.\d{0,2})?$/.test(a)) &&
      inRange(value, kind));
  const [min, max] = ranges[kind];
  function input(i: 0 | 1, label: string, suffix: string) {
    return (
      <label>
        <input
          aria-label={name + " " + label}
          aria-invalid={!valid}
          inputMode="decimal"
          value={i ? b : a}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const v = e.target.value.replace(",", ".");
            set(i ? [a, v] : [v, b]);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") set(null);
          }}
        />
        {suffix}
      </label>
    );
  }
  return (
    <div
      className="htMeasure"
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        if (valid && draft) {
          if (a !== first || b !== second) onValue(+value.toFixed(4));
          set(null);
        }
      }}
    >
      {imperial ? (
        <>
          {input(0, "feet", "ft")}
          {input(1, "inches", "in")}
        </>
      ) : kind === "tv" ? (
        input(0, "inches", "in")
      ) : (
        input(0, "cm", "cm")
      )}
      {!valid && (
        <small role="alert">
          Enter{" "}
          {kind === "tv"
            ? min + "–" + max + " in"
            : min / 10 + "–" + max / 10 + " cm"}
          {imperial ? " with inches below 12" : ""}. Still using{" "}
          {kind === "tv" ? mm + "″" : display(mm, unit)}.
        </small>
      )}
    </div>
  );
}

async function download(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const { width, height } = svg.viewBox.baseVal;
  const scale = Math.min(3600 / width, 1800 / height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  copy.removeAttribute("style");
  copy.setAttribute("width", String(canvas.width));
  copy.setAttribute("height", String(canvas.height));
  const img = new Image();
  img.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(copy));
  await img.decode();
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error();
  ctx.drawImage(img, 0, 0);
  const link = document.createElement("a");
  link.download = "height-comparison.png";
  link.href = canvas.toDataURL();
  link.click();
}

export default function Simulator({ start }: { start: Comparison | null }) {
  const [s, set] = useState(start ?? example);
  const [message, say] = useState(
    start ? "" : "Invalid comparison link. Showing the default heights.",
  );
  const [manual, show] = useState("");
  const [revision, reset] = useState(0);
  const ready = useReady();
  const sizes = useRef({
    sofa: { width: example.width, top: example.top },
    custom: { width: 800, top: 1800 },
  });
  function choose(object: Comparison["object"]) {
    if (s.object === "sofa" || s.object === "custom")
      sizes.current[s.object] = { width: s.width, top: s.top };
    update(
      object === "sofa" || object === "custom"
        ? { object, ...sizes.current[object] }
        : { object },
    );
  }
  const svg = useRef<SVGSVGElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const [overflow, showScroll] = useState(false);
  useEffect(() => {
    const panel = pane.current!;
    const resize = new ResizeObserver(() =>
      showScroll(panel.scrollWidth > panel.clientWidth + 1),
    );
    resize.observe(panel);
    resize.observe(svg.current!);
    return () => resize.disconnect();
  }, []);
  const data = result(s);
  const fmt = (n: number) => display(n, s.unit);
  const person = (i: number) => "Person " + letter(i);
  const title = (i: number) =>
    i < s.people.length ? person(i) : objectName(s);
  const other = s.people.findIndex((_, i) => i !== s.base);
  const compare = other < 0 ? s.people.length : other;
  const difference = data.items[compare]?.diff;
  function update(patch: Partial<Comparison>, clear = false) {
    const next = { ...s, ...patch };
    set(next);
    say("");
    show("");
    history.replaceState(
      null,
      "",
      clear ? heightPath : "?" + heightQuery(next),
    );
  }
  async function share() {
    const url = location.origin + heightPath + "?" + heightQuery(s);
    try {
      await navigator.clipboard.writeText(url);
      say("Comparison link copied.");
    } catch {
      show(url);
      say("Copy the link below.");
    }
  }
  const bed = findBed(s.bed)!;
  const label = letter(s.base);
  return (
    <main className="ht wrap">
      <div className="htBar">
        <Link href="/">
          <i />
          CompareBy<span>Size</span>
        </Link>
        <button
          disabled={!ready}
          onClick={() => {
            reset(revision + 1);
            sizes.current = {
              sofa: { width: example.width, top: example.top },
              custom: { width: 800, top: 1800 },
            };
            update(example, true);
          }}
        >
          <RotateCcw />
          Reset
        </button>
      </div>
      <h1>Height comparison</h1>
      <p>Compare people and everyday objects at the same scale.</p>
      <div className="htLayout">
        <section
          id="height-results"
          tabIndex={-1}
          className="htCard htResults"
          aria-label="Height results"
        >
          <div className="htBar">
            <h2 className="htSide">Side by side</h2>
            <a className="htJump" href="#edit-heights">
              Edit heights ↓
            </a>
            <div className="htUnits">
              {(["cm", "ft"] as const).map((u) => (
                <button
                  key={u}
                  disabled={!ready}
                  aria-pressed={s.unit === u}
                  onClick={() => update({ unit: u })}
                >
                  {u === "cm" ? "cm" : "ft / in"}
                </button>
              ))}
            </div>
          </div>
          <div
            className="htGraph"
            tabIndex={0}
            ref={pane}
            aria-label="Scroll to compare all heights"
            role="region"
          >
            <Chart s={s} data={data} svgRef={svg} />
          </div>
          {overflow && (
            <div className="htBar">
              <button
                disabled={!ready}
                onClick={() => pane.current?.scrollBy(-240, 0)}
              >
                ← Scroll left
              </button>
              <button
                disabled={!ready}
                onClick={() => pane.current?.scrollBy(240, 0)}
              >
                Scroll right →
              </button>
            </div>
          )}
          <div className="htSummary" aria-live="polite">
            {difference === undefined
              ? "Add another person or object to compare."
              : difference === 0
                ? title(compare) + " matches " + person(s.base) + " in height."
                : title(compare) +
                  " is " +
                  fmt(Math.abs(difference)) +
                  (difference > 0
                    ? other < 0 && s.object === "bed"
                      ? " longer than "
                      : " taller than "
                    : " shorter than ") +
                  person(s.base) +
                  "."}
          </div>
          <p>
            {hints[s.object]}{" "}
            {data.object && (
              <>
                Width {fmt(data.object.w)} ·{" "}
                {s.object === "bed" ? "Length" : "Height"} {fmt(data.object.h)}.
              </>
            )}
            {data.object && other >= 0 && data.object.h !== data.base && (
              <>
                {" "}
                {objectName(s)} {s.object === "bed" ? "length" : "height"} is{" "}
                {fmt(Math.abs(data.object.h - data.base))}{" "}
                {data.object.h >= data.base ? "above" : "below"}{" "}
                {person(s.base)}’s height.
              </>
            )}
          </p>

          <table aria-label="Height differences">
            <thead>
              <tr>
                <th>Item</th>
                <th>Height</th>
                <th>vs {label}</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r, i) => (
                <tr key={i}>
                  <th scope="row">{title(i)}</th>
                  <td>{fmt(r.h)}</td>
                  <td>
                    {i === s.base
                      ? "Reference"
                      : (r.diff > 0 ? "+" : r.diff < 0 ? "−" : "") +
                        fmt(Math.abs(r.diff))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Shared links include heights and object settings. The PNG includes
            the chart only.
          </p>
          <div className="htActions">
            <button disabled={!ready} className="primary" onClick={share}>
              <Link2 />
              Copy link
            </button>
            <button
              disabled={!ready}
              onClick={() =>
                download(svg.current!).catch(() =>
                  say("Image export unavailable. Use Copy link instead."),
                )
              }
            >
              <Download />
              Save PNG
            </button>
          </div>
          {manual && (
            <input
              aria-label="Comparison link"
              value={manual}
              readOnly
              onFocus={(e) => e.target.select()}
            />
          )}
          <div role="status">{message}</div>
        </section>
        <fieldset
          disabled={!ready}
          id="edit-heights"
          className="htCard htEditor"
          key={revision}
        >
          <h2>People · {s.people.length}/10</h2>
          {s.people.map((p, i) => {
            const replace = (patch: Partial<typeof p>) =>
              update({
                people: s.people.map((v, j) =>
                  i === j ? { ...p, ...patch } : v,
                ),
              });
            return (
              <div className="htPerson" key={i}>
                <div className="htBar">
                  <span
                    className="htName"
                    style={{ color: colors[i % colors.length] }}
                  >
                    {person(i)}
                  </span>
                  <button
                    aria-label={"Use " + person(i) + " as reference"}
                    aria-pressed={s.base === i}
                    onClick={() => update({ base: i })}
                  >
                    {s.base === i ? "✓ Reference" : "Set reference"}
                  </button>
                  <button
                    aria-label={"Remove " + person(i)}
                    disabled={s.people.length === 1}
                    onClick={() => {
                      reset(revision + 1);
                      update(removePerson(s, i));
                    }}
                  >
                    <X />
                  </button>
                </div>
                <div className="htRow">
                  <Measure
                    key={s.unit}
                    name={person(i)}
                    kind="person"
                    unit={s.unit}
                    mm={p.mm}
                    onValue={(mm) => replace({ mm })}
                  />
                  <select
                    aria-label={person(i) + " silhouette"}
                    value={p.shape}
                    onChange={(e) =>
                      replace({ shape: e.target.value as typeof p.shape })
                    }
                  >
                    {shapes.map((v) => (
                      <option value={v} key={v}>
                        {v[0].toUpperCase() + v.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
          <button
            className="htAdd"
            disabled={s.people.length === 10}
            onClick={() =>
              update({ people: [...s.people, { mm: 1700, shape: "regular" }] })
            }
          >
            <Plus />
            Add person
          </button>
          <h2>Compare with</h2>
          <div className="htOptions">
            {objects.map((object) => (
              <button
                aria-pressed={s.object === object}
                key={object}
                onClick={() => choose(object)}
              >
                {titles[object]}
              </button>
            ))}
          </div>
          <div key={s.object + s.unit}>
            {s.object === "tv" && (
              <>
                Screen diagonal
                <Measure
                  name="TV diagonal"
                  mm={s.tv}
                  unit={s.unit}
                  kind="tv"
                  onValue={(tv) => update({ tv })}
                />
              </>
            )}
            {s.object === "bed" && (
              <select
                aria-label="Mattress size"
                value={s.bed}
                onChange={(e) => update({ bed: e.target.value })}
              >
                {bed.market === "custom" && (
                  <option value={bedKey(bed)}>Custom mattress</option>
                )}
                {markets.map((m) => (
                  <optgroup label={m.name} key={m.id}>
                    {m.sizes.map((v) => (
                      <option value={m.id + "-" + v.id} key={v.id}>
                        {m.id.toUpperCase()} · {v.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}
            {(s.object === "sofa" || s.object === "custom") &&
              (["width", "top"] as const).map((k) => {
                const name = k === "width" ? "Object width" : "Object height";
                return (
                  <div key={k}>
                    {name}
                    <Measure
                      name={name}
                      mm={s[k]}
                      unit={s.unit}
                      kind={k}
                      onValue={(n) => update({ [k]: n })}
                    />
                  </div>
                );
              })}
          </div>
          <p>
            Silhouettes illustrate height only. Body shapes and furniture
            details are approximate.
          </p>
          <a className="htJump" href="#height-results">
            View comparison ↑
          </a>
        </fieldset>
      </div>
      <article>
        <h2>How do I compare two heights?</h2>
        <p>
          Enter each height in centimeters or feet and inches. Press Enter or
          leave the field to update the chart. Choose a reference to move the
          dashed line. A plus sign means the other item is taller. The drawing
          uses a shared baseline, so you can compare a couple’s height
          difference or see where a screen reaches relative to a person.
        </p>
        <h2>How big is the difference between 5′4″ and 6′0″?</h2>
        <p>
          Six feet is 72 inches. At 5 feet 4 inches, you are 64 inches tall. The
          difference is 8 inches, or 20.32 cm. Change units without retyping
          either height.
        </p>
        <button
          className="htAdd"
          disabled={!ready}
          onClick={() => {
            reset(revision + 1);
            update({
              people: [
                { mm: +(64 * units.in).toFixed(4), shape: "slim" },
                { mm: +(72 * units.in).toFixed(4), shape: "broad" },
              ],
              unit: "ft",
              object: "none",
              base: 0,
            });
            document.getElementById("height-results")?.focus();
          }}
        >
          Compare 5′4″ and 6′0″
        </button>
        <h2>Will a mattress be longer than I am?</h2>
        <p>
          Select Mattress and your local size. The chart turns the mattress
          upright so its length runs from your feet toward your head. A positive
          difference is extra length before allowing for pillows or sleeping
          position.
        </p>
      </article>
    </main>
  );
}
