"use client";
import { useMemo, useState } from "react";
import { ArrowUpRight, Box, RotateCcw } from "lucide-react";
import { rugPath, bedPath, finderPath } from "../catalog";
import { bedKey, bedQuery, markets, type Bed } from "../bed-model";
import {
  exampleFinder,
  finderQuery,
  preview,
  rankBeds,
  quarterTurn,
  type Choice,
  type Finder,
} from "../bed-finder";
import { adjustRoom, footprint, type Bedroom } from "../bedroom-model";
import { analyze, type Item } from "../furniture-model";
import { passage } from "../passage";
import { useReady } from "../use-ready";
import { Field, FloorPlan } from "../bed-size-comparison/bedroom";
import { FurnitureEditor } from "../bed-size-comparison/furniture";
import { dimensions, measure } from "../bed-size-comparison/drawing";

const reason = {
  size: "Too wide or long",
  conflict: "Furniture or door conflict",
  path: "Not enough access",
};
function name(b: Bed) {
  return b.market === "custom"
    ? "Custom " + b.width + " × " + b.length + " mm"
    : b.name;
}
export default function FinderApp({ start }: { start: Finder | null }) {
  const [finder, set] = useState(start ?? exampleFinder);
  const [selected, select] = useState<Item | null>(null);
  const [message, say] = useState(
    start ? "" : "Invalid link. Showing the example bedroom.",
  );
  const [manual, show] = useState("");
  const [revision, reset] = useState(0);
  const ready = useReady();
  const { state: s, market, all } = finder;
  const { unit, room } = s;
  const fmt = (n: number) => measure(n, unit);
  const list = useMemo(() => rankBeds(finder), [finder]);
  const matches = list.map((row) => row.best).filter((c) => !c.reason);
  const top = matches[0];
  const wallNames = ["top", "left", "bottom", "right"];
  const bestTurn = list.find((row) => !row.best.reason)?.turns ?? 0;
  const clearance = top
    ? analyze(top.room.layout, footprint(top.room, top.bed)).gaps
    : null;
  // Keep the editor on the same wall while users drag and resize furniture.
  const shown =
    list.find((row) => !row.first.reason)?.first ?? list[list.length - 1].first;
  const plan = preview(s, shown);
  const r = { ...plan.room, camera: "plan" as const };
  const f = footprint(r, shown.bed);
  const analysis = analyze(r.layout, f);
  const route =
    f.fits && !analysis.bad.size
      ? passage(f, r.layout, r.pathWidth, r.destination)
      : null;
  function update(next: Finder, clear = false) {
    set(next);
    say("");
    show("");
    history.replaceState(
      null,
      "",
      clear ? finderPath : "?" + finderQuery(next),
    );
  }
  function change(patch: Partial<Bedroom>) {
    update({ ...finder, state: { ...s, room: adjustRoom(room, patch) } });
  }
  const tools = {
    room: r,
    layout: r.layout,
    f,
    analysis,
    route,
    selected,
    select,
    change,
    unit,
  };
  function open(c: Choice) {
    const other = matches.find((v) => bedKey(v.bed) !== bedKey(c.bed));
    return (
      bedPath +
      "?" +
      bedQuery({
        ...preview(s, c, other?.bed),
        finderAccess: all ? "all" : "edge",
      }) +
      "#room-preview"
    );
  }
  async function share() {
    const url = location.origin + finderPath + "?" + finderQuery(finder);
    try {
      await navigator.clipboard.writeText(url);
      say("Room link copied.");
    } catch {
      show(url);
      say("Copy this room link.");
    }
  }
  const narrow = room.layout.door && room.layout.door.size < room.pathWidth;
  return (
    <main className="wrap bedApp finder" aria-busy={!ready}>
      <div className="bedRow findBar">
        <a href={bedPath}>← Bed size comparison</a>
        <button
          disabled={!ready}
          onClick={() => {
            select(null);
            reset(revision + 1);
            update(exampleFinder, true);
          }}
        >
          <RotateCcw />
          Reset
        </button>
      </div>
      <h1>What size bed fits my room?</h1>
      <section className="findAnswer" aria-live="polite">
        <div>
          <span>
            {top ? "Widest match" : "No match"} · {fmt(room.width)} ×{" "}
            {fmt(room.depth)}
          </span>
          <h2>
            {top
              ? name(top.bed) + " · " + dimensions(top.bed, unit)
              : "No size meets every condition"}
          </h2>
          <p>
            {top ? (
              <>
                Headboard on the {wallNames[bestTurn]} wall of the plan ·{" "}
                {fmt(footprint(top.room, top.bed).left)} from the left when
                facing the headboard.{" "}
              </>
            ) : narrow ? (
              "The doorway is narrower than your path. "
            ) : list.every((v) => v.best.reason === "size") ? (
              "The room is too small for the listed beds and frame. "
            ) : (
              "Check furniture, door swing and the required path. "
            )}
            {room.layout.door ? (
              <>
                {" "}
                {fmt(room.pathWidth)} path to{" "}
                {all
                  ? "both sides and the foot"
                  : room.destination === "foot"
                    ? "the foot"
                    : "the " + room.destination + " side"}{" "}
                required.
              </>
            ) : (
              "No door set. Only edge clearance is checked, not a route."
            )}
            {top && !room.extraWidth && !room.extraLength && " Mattress only."}
          </p>
        </div>
        {clearance && (
          <div className="findGaps">
            <span>Nearest gaps</span>
            {(["left", "right", "foot"] as const).map((k) => (
              <div key={k}>
                {k}
                <output>{fmt(clearance[k])}</output>
              </div>
            ))}
          </div>
        )}
        {top && (
          <a className="findPrimary" href={open(top)}>
            <Box />
            Open in 3D
          </a>
        )}
      </section>
      <div className="bedRow findBar">
        <a href="#ranked-beds">Compare sizes ({matches.length} fit) ↓</a>
        {top && (
          <a href={rugPath + "?" + bedQuery(preview(s, top))}>
            Find a rug for this bed
          </a>
        )}
        <button disabled={!ready} onClick={share}>
          Copy room link
        </button>
      </div>
      <div role="status">{message}</div>
      {manual && (
        <input
          aria-label="Room link"
          value={manual}
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
      <noscript>Enable JavaScript to change the example room.</noscript>
      <fieldset key={revision} disabled={!ready} className="findGrid">
        <section className="roomSettings">
          <div className="bedRow">
            <h2>Your room</h2>
            <div className="bedSwitch">
              {(["in", "cm", "mm"] as const).map((u) => (
                <button
                  key={u}
                  aria-pressed={unit === u}
                  onClick={() =>
                    update({ ...finder, state: { ...s, unit: u } })
                  }
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
          <div className="bedFields">
            {(["width", "depth"] as const).map((field) => (
              <Field key={field} field={field} s={s} change={change} />
            ))}
          </div>
          <div className="findPresets">
            {[10, 12, 14].map((ft) => (
              <button
                key={ft}
                onClick={() =>
                  change({
                    width: ft === 14 ? 3657.6 : 3048,
                    depth: (ft * 3048) / 10,
                  })
                }
              >
                {ft === 14 ? 12 : 10} × {ft} ft
              </button>
            ))}
          </div>
          <label>
            Mattress sizes
            <select
              value={market}
              onChange={(e) => update({ ...finder, market: e.target.value })}
            >
              {markets.map((m) => (
                <option value={m.id} key={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <div className="bedFields">
            <Field field="pathWidth" s={s} change={change} />
            <label>
              Access needed
              <select
                value={all ? "all" : room.destination}
                onChange={(e) => {
                  const v = e.target.value;
                  update({
                    ...finder,
                    all: v === "all",
                    state: {
                      ...s,
                      room: {
                        ...room,
                        destination:
                          v === "all" ? "foot" : (v as Bedroom["destination"]),
                      },
                    },
                  });
                }}
              >
                <option value="all">All 3 edges</option>
                <option value="foot">Foot only</option>
                <option value="left">Left side</option>
                <option value="right">Right side</option>
              </select>
            </label>
          </div>
          <details open={!!(room.extraWidth || room.extraLength) || undefined}>
            <summary>Allow for a bed frame</summary>
            <p>Enter the total extra width and length beyond the mattress.</p>
            <div className="bedFields">
              {(["extraWidth", "extraLength"] as const).map((field) => (
                <Field key={field} field={field} s={s} change={change} />
              ))}
            </div>
          </details>
          <p>
            {room.extraWidth || room.extraLength
              ? "Frame allowance included."
              : "Mattress only. Add your frame above."}{" "}
            We check all four walls and prefer a centered bed. Path width is
            your preference.
          </p>
          <a href="#bedroom-plan">Edit furniture and door ↓</a>
        </section>
        <section className="findPlan">
          <div className="bedRow">
            <h2>
              {shown.reason ? "Test layout" : "Best on this wall"} ·{" "}
              {name(shown.bed)}
            </h2>
            <button onClick={() => change(quarterTurn(room))}>Turn 90°</button>
          </div>
          <p>
            Headboard at the top of the plan ({room.wall} wall).{" "}
            {shown.reason
              ? reason[shown.reason] + ". "
              : route
                ? "Shaded route to the " +
                  (room.destination === "foot"
                    ? "foot"
                    : room.destination + " side") +
                  ". "
                : ""}
            Drag a piece or select it below to edit.
          </p>
          {top && bestTurn !== 0 && (
            <button className="findTurn" onClick={() => change(top.room)}>
              Show recommended {name(top.bed)} layout
            </button>
          )}
          <div id="bedroom-plan" tabIndex={-1} className="bedroomStage">
            <FloorPlan s={{ ...plan, room: r }} tools={tools} />
          </div>
          <FurnitureEditor {...tools} hidePathFields />
          <a href="#ranked-beds">See updated sizes ↓</a>
        </section>
      </fieldset>
      <section id="ranked-beds">
        <h2>Bed sizes ranked by width</h2>
        <p>
          Each match opens as bed A in the 3D bedroom. Bed B shares its position
          and may need a different layout. Walls refer to the plan above.
          Offsets face the headboard. We rank by width, then length.
        </p>
        <table aria-label="Recommended bed sizes">
          <thead>
            <tr>
              <th>Mattress</th>
              <th>Headboard wall or issue</th>
              <th>Layout</th>
            </tr>
          </thead>
          <tbody>
            {[...list]
              .sort((a, b) => Number(!!a.best.reason) - Number(!!b.best.reason))
              .map(({ best: c, turns }) => (
                <tr key={bedKey(c.bed)}>
                  <th scope="row">
                    {name(c.bed)}
                    <small>{dimensions(c.bed, unit)}</small>
                  </th>
                  <td>
                    {c.reason ? (
                      reason[c.reason]
                    ) : (
                      <>
                        {wallNames[turns]} wall
                        <small>
                          {fmt(footprint(c.room, c.bed).left)} from left
                        </small>
                      </>
                    )}
                  </td>
                  <td>
                    {c.reason ? (
                      "No fit"
                    ) : (
                      <a
                        href={open(c)}
                        aria-label={"Open " + name(c.bed) + " in 3D"}
                      >
                        3D <ArrowUpRight />
                      </a>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <a href="#room-width">Adjust room size ↑</a>
      </section>
      <article>
        <h2>Can a queen or king bed fit in a 10 × 10 ft room?</h2>
        <p>
          A centered US Queen leaves 30 inches on each side. A US King leaves 22
          inches. Both leave 40 inches at the foot before adding a frame or
          furniture. With a 24-inch path on both sides, the King falls short
          even in an empty room. A California King is 72 inches wide. That
          leaves exactly 24 inches per side, so even a small amount of extra
          frame width can change the result.
        </p>
        <p>
          Nearest gaps measure the closest furniture or wall along each edge. A
          nightstand near the headboard can narrow a gap without blocking the
          path to the middle of that side.
        </p>
        <h2>How does the bedroom calculator check walkways?</h2>
        <p>
          For each size we try positions in 1% steps along the available space
          on each wall, starting at the center. Left and right face the
          headboard. With a door, a square the width of your path must reach the
          midpoint of each requested edge from the open doorway. Without a door
          we check the narrowest gap along each requested edge. Exact fits
          count.
        </p>
        <p>
          Only open storage is tested for drawer extension and wardrobe swing.
          Toggle them in the plan to check clearance. The room is rectangular
          and furniture stays in place when testing beds. Check actual product
          dimensions, handles and obstructions before buying.
        </p>
        <a href={markets.find((m) => m.id === market)!.url}>
          Mattress size source · {markets.find((m) => m.id === market)!.source}
        </a>
      </article>
    </main>
  );
}
