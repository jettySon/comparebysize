"use client";
import Link from "next/link";
import { units } from "../model";
import { useRef, useState } from "react";
import { Box, Link2, RotateCcw } from "lucide-react";
import { bedPath, livingPath, rugPaths } from "../catalog";
import { bedKey, bedQuery, findBed, markets, type Beds } from "../bed-model";
import { adjustRoom, footprint, type Bedroom } from "../bedroom-model";
import { newItem } from "../furniture-model";
import {
  livingQuery,
  resize,
  preset,
  forms,
  move,
  type Living,
} from "../living-model";
import {
  applyRug,
  compareRugs,
  rugExample,
  rugQuery,
  type Rugs,
  type Issue,
  type Space,
} from "../rug-model";
import { Field } from "../length-field";
import { useReady } from "../use-ready";
import { Plan } from "./plan";

function editor(space: Space) {
  return "room" in space
    ? bedPath + "?" + bedQuery({ ...space, view: "room" }) + "#room-preview"
    : livingPath + "?" + livingQuery(space);
}
function name(id: string) {
  return id === "original"
    ? "Existing rug"
    : id === "custom"
      ? "Custom"
      : id.replace("x", " × ").replace(/(cm|ft)$/, " $1");
}
function reasons(bed: boolean): Record<Issue, string> {
  return {
    layout:
      "Fix furniture overlaps, door conflicts or room bounds in the planner.",
    wall: "Extends past a wall.",
    sides: "Too little rug at the sides.",
    foot: bed ? "Too short at the foot." : "Does not reach the sofa front.",
    door: "Crosses the door swing.",
    other: bed ? "Under a desk or wardrobe." : "Under the media console.",
    stands: "Check nightstand coverage.",
    table: "Table extends off the rug.",
    coverage: "Does not match this placement.",
  };
}
export default function Calculator({
  start,
  index,
  title,
}: {
  start: Rugs | null;
  index: number;
  title: string;
}) {
  const ready = useReady();
  const [s, set] = useState(start ?? rugExample(index));
  const [notice, say] = useState(
    start ? "" : "Invalid rug link. Showing the example layout.",
  );
  const [manual, show] = useState("");
  const previous = useRef<Rugs | null>(null);
  const {
    space,
    space: { unit },
  } = s;
  const bed = "room" in space ? space : null;
  const living = "sw" in space ? space : null;
  const result = compareRugs(s);
  const { scene, a, b, best, rows, list } = result;
  const selected = bed?.[bed.room.active];
  const matchingGuide =
    index === 0 ||
    (index === 3
      ? !!living
      : selected?.market === "us" &&
        selected.id === (index === 1 ? "queen" : "king"));
  const extent = {
    w: Math.max(scene.width, a.rect.x + a.rect.w, b.rect.x + b.rect.w),
    d: Math.max(scene.depth, a.rect.y + a.rect.d, b.rect.y + b.rect.d),
  };
  const issue = reasons(scene.bed);
  const fmt = (n: number) => {
    const v = n / units[unit];
    return (
      (Math.abs(n) < 1e-7
        ? "0"
        : (v < 0 ? "−" : "") +
          (Math.abs(v) < 0.01 ? "<0.01" : Number(Math.abs(v).toFixed(2)))) +
      " " +
      unit
    );
  };
  function update(next: Rugs, reset = false) {
    set(next);
    say("");
    show("");
    history.replaceState(
      null,
      "",
      rugPaths[index] + (reset ? "" : "?" + rugQuery(next)),
    );
  }
  function change(patch: Partial<Rugs>) {
    update({ ...s, ...patch });
  }
  function switchRoom() {
    const next = previous.current ?? rugExample(bed ? 3 : 0);
    previous.current = s;
    update({ ...next, space: { ...next.space, unit } });
  }
  function bedroom(patch: Partial<Bedroom>) {
    if (!bed) return;
    const room = adjustRoom(bed.room, patch);
    const mat = bed.mat;
    const lost =
      mat &&
      (mat.x + mat.w > room[room.wall] + 1e-7 ||
        mat.y + mat.d > room[room.wall === "width" ? "depth" : "width"] + 1e-7);
    change({
      space: { ...bed, room, mat: lost ? undefined : mat },
      ...(lost ? { a: "auto", b: "adjacent" } : {}),
    });
    if (lost) say("The existing rug no longer fits. Showing standard sizes.");
  }
  function sofa(patch: Partial<Living>) {
    if (living) change({ space: { ...living, ...patch } });
  }
  function dimension(width: boolean, v: number) {
    if (living)
      sofa(resize(living, width ? v : living.width, width ? living.depth : v));
    if (bed)
      bedroom({
        [(bed.room.wall === "width") === width ? "width" : "depth"]: v,
      });
  }
  async function share() {
    const url = location.origin + rugPaths[index] + "?" + rugQuery(s);
    try {
      await navigator.clipboard.writeText(url);
      say("Comparison link copied.");
    } catch {
      show(url);
      say("Copy this comparison link.");
    }
  }
  const target = bed ? "Side & foot target" : "Side target";
  const controls = (["a", "b"] as const).map((key, i) => {
    const id = key.toUpperCase(),
      r = i ? b : a;
    return (
      <div className={"rugOption rug" + id} key={key}>
        <label>
          Rug {id}
          <select
            id={"rug" + id}
            aria-label={"Rug " + id}
            value={s[key]}
            onChange={(e) => change({ [key]: e.target.value })}
          >
            <option value={i ? "adjacent" : "auto"}>
              {i ? "Nearby" : "Auto"} ·{" "}
              {name(i ? result.nearby.id : result.fallback.id)}
            </option>
            {rows.map((t) => (
              <option key={t.id} value={t.id}>
                {name(t.id)}
              </option>
            ))}
          </select>
        </label>
        <Plan scene={scene} result={r} extent={extent} id={id} />
        <strong>{name(r.id)}</strong>
        <span>
          {fmt(r.rect.w)} × {fmt(r.rect.d)}
        </span>
        <p className={r.issues.length ? "rugWarn" : "rugPass"}>
          {r.issues.length
            ? r.issues.map((k) => issue[k]).join(" ")
            : "Meets your settings"}
        </p>
        {!r.issues.includes("wall") && (
          <a className="rug3d" href={editor(applyRug(space, r.rect))}>
            <Box />
            View {id} in 3D
          </a>
        )}
      </div>
    );
  });
  return (
    <main className="wrap rugs">
      <div className="rugBar">
        <Link href="/">
          CompareBy<span>Size</span>
        </Link>
        <button
          disabled={!ready}
          onClick={() => {
            previous.current = null;
            update(rugExample(index), true);
          }}
        >
          <RotateCcw />
          Reset
        </button>
        <button className="primary" disabled={!ready} onClick={share}>
          <Link2 />
          Copy link
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {manual && (
        <input
          aria-label="Comparison link"
          readOnly
          value={manual}
          onFocus={(e) => e.target.select()}
        />
      )}
      <h1>
        {matchingGuide
          ? title
          : bed
            ? "Bedroom Rug Size Calculator"
            : "Living Room Rug Size Calculator"}
      </h1>
      <div className="rugBar rugTools">
        <div>
          {["Bedroom", "Living room"].map((label, i) => (
            <button
              key={label}
              disabled={!ready}
              aria-pressed={!!bed === (i === 0)}
              onClick={() => {
                if (!!bed !== (i === 0)) switchRoom();
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div>
          {(["in", "cm", "mm"] as const).map((u) => (
            <button
              disabled={!ready}
              key={u}
              aria-pressed={unit === u}
              onClick={() => change({ space: { ...space, unit: u } })}
            >
              {u}
            </button>
          ))}
        </div>
      </div>
      <div className="rugJump">
        <span>
          {selected ? selected.name : "Sofa"} · {fmt(scene.width)} ×{" "}
          {fmt(scene.depth)}
        </span>
        <a href="#rug-settings">Edit room ↓</a>
      </div>
      <div className="rugLead" id="rug-result" aria-live="polite">
        <strong>
          {best ? "Recommended · " + name(best.id) : "No standard match"}
        </strong>
        <span>
          {best
            ? "Smallest listed " +
              (s.metric ? "metric" : "US") +
              " rug meeting your settings."
            : "Review the sizes below or adjust your layout and target."}
        </span>
      </div>
      <noscript>
        Enable JavaScript to change the example and compare other sizes.
      </noscript>
      <fieldset disabled={!ready} className="rugGrid">
        <section className="rugSettings" id="rug-settings">
          <h2>Your {bed ? "bedroom" : "living room"}</h2>
          <div className="rugPair">
            <Field
              label="Room width"
              unit={unit}
              n={scene.width}
              min={bed ? 1200 : 2800}
              max={bed ? 12000 : 8000}
              precision={bed ? 4 : 2}
              save={(v) => dimension(true, v)}
            />
            <Field
              label="Room depth"
              unit={unit}
              n={scene.depth}
              min={bed ? 1200 : 2500}
              max={bed ? 12000 : 10000}
              precision={bed ? 4 : 2}
              save={(v) => dimension(false, v)}
            />
          </div>
          {bed && selected && (
            <>
              <label>
                Bed size
                <select
                  aria-label="Bed size"
                  value={bedKey(selected)}
                  onChange={(e) =>
                    change({
                      space: {
                        ...bed,
                        [bed.room.active]: findBed(e.target.value)!,
                      },
                    })
                  }
                >
                  {selected.market === "custom" && (
                    <option value={bedKey(selected)}>Custom bed</option>
                  )}
                  {markets.map((m) => (
                    <optgroup key={m.id} label={m.name}>
                      {m.sizes.map((t) => (
                        <option value={m.id + "-" + t.id} key={t.id}>
                          {m.id.toUpperCase()} · {t.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <p>
                {bed.room.extraWidth || bed.room.extraLength
                  ? "With frame"
                  : "Mattress only"}{" "}
                · {fmt(scene.parts[0].w)} × {fmt(scene.parts[0].d)}
              </p>
            </>
          )}
          {living && (
            <div className="rugPair">
              <label>
                Sofa
                <select
                  aria-label="Sofa"
                  value={living.seats}
                  onChange={(e) =>
                    sofa(preset(living, +e.target.value as Living["seats"]))
                  }
                >
                  {[2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} seats
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Shape
                <select
                  aria-label="Shape"
                  value={living.form}
                  onChange={(e) =>
                    sofa({ form: e.target.value as Living["form"] })
                  }
                >
                  {forms.map((f, i) => (
                    <option value={f} key={f}>
                      {
                        [
                          "Straight",
                          "Left chaise",
                          "Right chaise",
                          "U-shaped",
                          "Recliner",
                        ][i]
                      }
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <label>
            Placement
            <select
              aria-label="Placement"
              value={+s.full}
              onChange={(e) => change({ full: e.target.value === "1" })}
            >
              <option value="0">
                {bed ? "Lower bed · skip nightstands" : "Front of sofa"}
              </option>
              <option value="1">
                {bed ? "Full bed + nightstands" : "Whole sofa"}
              </option>
            </select>
          </label>
          <div className="rugPair">
            <Field
              n={s.target}
              label={target}
              unit={unit}
              min={0}
              max={1500}
              save={(v) => change({ target: v })}
            />
            <label>
              Rug sizes
              <select
                aria-label="Rug sizes"
                value={+s.metric}
                onChange={(e) => change({ metric: e.target.value === "1" })}
              >
                <option value="0">Feet</option>
                <option value="1">Metric</option>
              </select>
            </label>
          </div>
          <details>
            <summary>Furniture &amp; position</summary>
            {bed && selected && (
              <>
                <div className="rugPair">
                  {(["extraWidth", "extraLength"] as const).map((k, i) => (
                    <Field
                      key={k}
                      n={bed.room[k]}
                      label={i ? "Added length" : "Added width"}
                      unit={unit}
                      min={0}
                      max={800}
                      save={(v) => bedroom({ [k]: v })}
                    />
                  ))}
                </div>
                <label>
                  Bed position · {bed.room.position}% from left
                  <input
                    aria-label="Bed position"
                    type="range"
                    min="0"
                    max="100"
                    value={bed.room.position}
                    onChange={(e) => bedroom({ position: +e.target.value })}
                  />
                </label>
                {(
                  ["nightstand", "second", "wardrobe", "desk", "door"] as const
                ).map((k, i) => (
                  <button
                    key={k}
                    aria-pressed={!!bed.room.layout[k]}
                    onClick={() => {
                      const layout = { ...bed.room.layout };
                      if (layout[k]) delete layout[k];
                      else
                        Object.assign(
                          layout,
                          newItem(k, footprint(bed.room, selected)),
                        );
                      bedroom({ layout });
                    }}
                  >
                    {
                      [
                        "Nightstand 1",
                        "Nightstand 2",
                        "Wardrobe",
                        "Desk",
                        "Door",
                      ][i]
                    }
                  </button>
                ))}
              </>
            )}
            {living && (
              <>
                <div className="rugPair">
                  <Field
                    label="Sofa width"
                    n={living.sw}
                    min={1200}
                    max={5500}
                    unit={unit}
                    save={(sw) =>
                      sofa({
                        sw,
                        chaise: Math.min(living.chaise, Math.floor(sw / 2)),
                        seat: 0,
                      })
                    }
                  />
                  <Field
                    label="Sofa depth"
                    n={living.sd}
                    min={600}
                    max={1600}
                    unit={unit}
                    save={(sd) => sofa({ sd })}
                  />
                </div>
                <div className="rugPair">
                  <Field
                    label="Side offset"
                    n={living.offset}
                    min={-4000}
                    max={4000}
                    unit={unit}
                    save={(offset) => sofa({ offset })}
                  />
                  <Field
                    label="Seat distance"
                    n={living.distance}
                    min={1000}
                    max={9200}
                    unit={unit}
                    save={(distance) =>
                      sofa(move(living, "sofa", 0, distance - living.distance))
                    }
                  />
                </div>
                <button
                  aria-pressed={living.showTable}
                  onClick={() => sofa({ showTable: !living.showTable })}
                >
                  Coffee table
                </button>
                <button
                  aria-pressed={living.entry}
                  onClick={() => sofa({ entry: !living.entry })}
                >
                  Door
                </button>
                {living.form === "recliner" && (
                  <button
                    aria-pressed={living.open}
                    onClick={() => sofa({ open: !living.open })}
                  >
                    Extend recliner
                  </button>
                )}
              </>
            )}
          </details>
          <a className="rugJump" href="#rug-result">
            See comparison ↑
          </a>
          <a href={editor(space)}>
            Edit layout in {bed ? "bedroom" : "living room"} planner ↗
          </a>
          <p>
            Move furniture there, then choose Compare rugs to bring the layout
            back.
          </p>
        </section>
        <section className="rugCompare">
          <div className="rugPair">{controls}</div>
          {(s.a === "custom" || s.b === "custom") && (
            <div className="rugPair">
              {(["w", "d"] as const).map((k, i) => (
                <Field
                  key={k}
                  n={s.custom[k]}
                  label={i ? "Rug depth" : "Rug width"}
                  min={200}
                  max={i ? 10000 : 8000}
                  unit={unit}
                  save={(v) => change({ custom: { ...s.custom, [k]: v } })}
                />
              ))}
            </div>
          )}
          <table aria-label="Rug comparison">
            <thead>
              <tr>
                <th>Exposed rug</th>
                <th>Rug A</th>
                <th>Rug B</th>
              </tr>
            </thead>
            <tbody>
              {(["left", "side", "foot", "gap"] as const).map((k, i) => (
                <tr key={k}>
                  <th scope="row">
                    {
                      [
                        "Left",
                        "Right",
                        bed ? "At foot" : "In front",
                        "Wall gap",
                      ][i]
                    }
                  </th>
                  <td>{fmt(a[k])}</td>
                  <td>{fmt(b[k])}</td>
                </tr>
              ))}
              <tr>
                <th scope="row">From left wall</th>
                <td>{fmt(a.rect.x)}</td>
                <td>{fmt(b.rect.x)}</td>
              </tr>
              <tr>
                <th scope="row">{bed ? "From head wall" : "From TV wall"}</th>
                <td>{fmt(a.rect.y)}</td>
                <td>{fmt(b.rect.y)}</td>
              </tr>
            </tbody>
          </table>
          <p>
            Both plans use the same scale. Negative values show a shortfall.
            Wall gap is the closest edge
            {s.full && bed ? ", excluding the head wall" : ""}.
          </p>
        </section>
        <section className="rugList">
          <h2>Which sizes work?</h2>
          <p>
            Targets are adjustable preferences. Check door height and actual
            furniture legs before buying.
          </p>
          {list.map((r) => (
            <div key={r.id}>
              <strong>{name(r.id)}</strong>
              <span>
                {r.issues.length
                  ? r.issues.map((k) => issue[k]).join(" ")
                  : r === best
                    ? "Recommended"
                    : "Meets settings"}
              </span>
              <button
                aria-label={"Compare " + name(r.id)}
                onClick={() => {
                  change({ b: r.id });
                  document.getElementById("rugB")?.focus();
                }}
              >
                Compare
              </button>
            </div>
          ))}
        </section>
      </fieldset>
    </main>
  );
}
