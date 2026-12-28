"use client";
import { linkParams } from "../link-params";
import { useReady } from "../use-ready";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BedDouble,
  Box,
  CircleAlert,
  CircleCheck,
  DoorOpen,
  CornerUpRight,
  MoveVertical,
  RotateCcw,
  Share2,
  Sofa,
  PanelsTopLeft,
  Rotate3D,
  Lightbulb,
  StairsArrowUpRight,
  Users,
} from "lucide-react";
import {
  example,
  items,
  level,
  limits,
  frame,
  routeStages,
  inspect,
  suggest,
  readMove,
  moveQuery,
  type Move,
  type Angles,
  type Section,
  type Dimension,
} from "../moving-model";
import { units, type Unit } from "../model";
import { measure } from "../bed-size-comparison/drawing";
import { livingPath, bedPath } from "../catalog";
import { DeviceSave } from "../saved";
import { Field } from "../length-field";
import { stairs } from "../stair-model";
import { Stage } from "./stage";

const invalid = "Invalid move link. Showing the example sofa instead.";
const names = {
  sofa: "Sofa",
  wardrobe: "Wardrobe",
  mattress: "Mattress",
  box: "Box",
};
const icons = {
  sofa: Sofa,
  wardrobe: PanelsTopLeft,
  mattress: BedDouble,
  box: Box,
};
const labels = {
  length: "Length",
  depth: "Depth",
  height: "Height",
  padding: "Wrap per side",
  threshold: "Threshold",
  carry: "Carry height",
  sideSpace: "Each side",
  endSpace: "Each end",
  workerHeight: "Mover height",
  stairWidth: "Stair width",
  headroom: "Headroom",
  riser: "Riser",
  tread: "Tread",
  landingWidth: "Landing width",
  landingDepth: "Landing depth",
  doorWidth: "Door width",
  doorHeight: "Door height",
  hallWidth: "Hall width",
  exitWidth: "Exit width",
  ceiling: "Ceiling",
  liftDoor: "Entry width",
  liftHeight: "Entry height",
  carWidth: "Cabin width",
  carDepth: "Cabin depth",
  carHeight: "Cabin height",
  bend: "Corner reserve",
};
const stations = {
  door: "Doorway",
  hall: "Hallway",
  lift: "Elevator",
  stairs: "Stairs",
};
const stationIcons = {
  door: DoorOpen,
  hall: CornerUpRight,
  lift: MoveVertical,
  stairs: StairsArrowUpRight,
};
const angleLabels = { yaw: "Rotate", tilt: "Tilt up", roll: "Roll" };
const decode = (raw: string) =>
  raw ? readMove(new URLSearchParams(raw)) : null;
const title = (s: Move) =>
  names[s.kind] + " · " + measure(s.length, s.unit) + " · " + stations[s.stage];
const verdict = (r: Section) =>
  r.clear
    ? "Clear"
    : r.worst.gap < 0
      ? "Blocked"
      : r.uncertain
        ? "Unverified"
        : "Exact fit";
const gap = (n: number, unit: Unit) =>
  measure(Math.abs(n), unit) + (n < 0 ? " short" : " spare");
function describe(p: Angles) {
  const terms = (Object.keys(angleLabels) as (keyof Angles)[])
    .filter((k) => p[k])
    .map((k) => angleLabels[k] + " " + p[k] + "°");
  return terms.join(" + ") || "Carry level";
}
type Tools = {
  s: Move;
  change: (patch: Partial<Move>, replace?: boolean) => void;
};
function AnglesPanel({ s, change }: Tools) {
  const moved = useRef(false);
  const f = frame(s);
  return (
    <section className="mvCard mvAngles">
      <div className="mvRow">
        <h2>
          <Rotate3D /> Carrying angles
        </h2>
        <button onClick={() => change(level)}>Level</button>
      </div>
      {(Object.keys(angleLabels) as (keyof Angles)[]).map((k) => (
        <label key={k}>
          {angleLabels[k]}
          <input
            type="range"
            aria-label={angleLabels[k]}
            min="0"
            max="90"
            value={s[k]}
            aria-valuetext={s[k] + " degrees"}
            onPointerDown={() => (moved.current = false)}
            onLostPointerCapture={() => (moved.current = false)}
            onBlur={() => (moved.current = false)}
            onChange={(e) => {
              change({ [k]: +e.target.value }, moved.current);
              moved.current = true;
            }}
          />
          <output>{s[k]}°</output>
        </label>
      ))}
      <p>Starting width × depth × height</p>
      <b>{[f.x, f.z, f.y].map((x) => measure(x * 2, s.unit)).join(" × ")}</b>
    </section>
  );
}
function Measurements({ s, change, r }: Tools & { r: Section }) {
  const { rise, run, flight, angle } = stairs(s);
  const pitch = Math.round((Math.atan2(s.riser, s.tread) * 180) / Math.PI);
  const fields = (...list: Dimension[]) => (
    <div className="mvFields">
      {list.map((k) => {
        const [min, max] = limits(k);
        return (
          <Field
            key={k + s.unit + s[k]}
            label={labels[k]}
            n={s[k]}
            unit={s.unit}
            min={min}
            max={max}
            save={(v) => change({ [k]: v })}
          />
        );
      })}
    </div>
  );
  return (
    <section className="mvCard mvMeasure" id="measurements">
      <h2>Furniture</h2>
      <div className="mvItems">
        {(Object.keys(items) as Move["kind"][]).map((kind) => {
          const Icon = icons[kind];
          return (
            <button
              key={kind}
              aria-pressed={s.kind === kind}
              onClick={() => {
                if (s.kind !== kind) change({ kind, ...items[kind], ...level });
              }}
            >
              <Icon />
              {names[kind]}
            </button>
          );
        })}
      </div>
      {fields("length", "depth", "height", "padding")}
      <p>
        Measure the outside edges, including feet and handles. Add packing on
        each face.
      </p>
      <div className="mvRow">
        <h2>
          {s.stage === "stairs"
            ? "Stair dimensions"
            : stations[s.stage] + " sizes"}
        </h2>
        <a href="#route">See path ↑</a>
      </div>
      {s.stage === "hall" && (
        <div className="group">
          {(["right", "straight"] as const).map((turn) => (
            <button
              key={turn}
              aria-pressed={s.turn === turn}
              onClick={() => change({ turn })}
            >
              {turn === "right" ? "90° corner" : "Straight hall"}
            </button>
          ))}
        </div>
      )}
      {s.stage === "door" ? (
        <>
          {fields("doorWidth", "doorHeight", "threshold")}
          <p>
            Measure door height from the floor to the lintel. Carry height must
            clear the threshold.
          </p>
        </>
      ) : s.stage === "stairs" ? (
        <>
          <div className="group mvTurns" aria-label="Stair layout">
            {(["straight", "quarter", "return"] as const).map((k) => (
              <button
                key={k}
                aria-pressed={s.stairTurn === k}
                onClick={() => change({ stairTurn: k })}
              >
                {k === "straight"
                  ? "Straight"
                  : k === "quarter"
                    ? "90° turn"
                    : "180° turn"}
              </button>
            ))}
          </div>
          {fields("stairWidth", "headroom", "riser", "tread")}
          <label className="mvSteps">
            Steps per flight
            <input
              type="range"
              min="1"
              max="30"
              value={s.steps}
              aria-label="Steps per flight"
              onChange={(e) => change({ steps: +e.target.value })}
            />
            <output>{s.steps}</output>
          </label>
          {angle !== 0 && fields("landingWidth", "landingDepth")}
          <div className="mvPitch">
            <b>
              {angle ? "Two equal flights" : "One flight"} · {pitch}°
            </b>
            <p>
              Each climbs {measure(rise, s.unit)} over {measure(run, s.unit)}.
            </p>
            <button onClick={() => change({ yaw: 0, tilt: pitch })}>
              Try {pitch}° uphill tilt
            </button>
          </div>
          <p>
            Use clear width between rails and vertical headroom above the line
            through the step edges.{" "}
            {angle !== 0 && "The entire turn must fit on the landing."}{" "}
            {angle === 180 &&
              flight < s.stairWidth &&
              "Each flight is limited to half the landing width (" +
                measure(flight, s.unit) +
                ")."}
          </p>
        </>
      ) : s.stage === "hall" ? (
        s.turn === "straight" ? (
          fields("hallWidth", "ceiling")
        ) : (
          fields("hallWidth", "exitWidth", "ceiling")
        )
      ) : (
        fields("liftDoor", "liftHeight", "carWidth", "carDepth", "carHeight")
      )}
      <div className="mvCarry" id="crew">
        <div className="mvRow">
          <h2>
            <Users /> Carry &amp; crew
          </h2>
          <a href="#route">View ↑</a>
        </div>
        {fields("carry")}
        <p>
          Gap under the load above the floor or stair slope. Applies to all
          sections.
        </p>
        <label className="mvLift">
          <input
            type="checkbox"
            checked={s.crew === "yes"}
            onChange={(e) => change({ crew: e.target.checked ? "yes" : "no" })}
          />
          Reserve mover space
        </label>
        {s.crew === "yes" && (
          <>
            {fields("sideSpace", "endSpace", "workerHeight")}
            <p>
              Blue dashes show the space around the load. Reserve room for hands
              on both sides and for movers ahead and behind. Enter standing
              height separately.
            </p>
          </>
        )}
      </div>
      <p className="mvInline" data-status={verdict(r)}>
        {verdict(r)} · {labels[r.worst.key]} · {gap(r.worst.gap, s.unit)}
      </p>
      <label className="mvLift">
        <input
          type="checkbox"
          checked={s.elevator === "yes"}
          onChange={(e) =>
            change({
              elevator: e.target.checked ? "yes" : "no",
              stage: s.stage === "lift" ? "door" : s.stage,
            })
          }
        />{" "}
        Include elevator
      </label>
      <label className="mvLift">
        <input
          type="checkbox"
          checked={s.includeStairs === "yes"}
          onChange={(e) =>
            change({
              includeStairs: e.target.checked ? "yes" : "no",
              stage: e.target.checked
                ? "stairs"
                : s.stage === "stairs"
                  ? "door"
                  : s.stage,
            })
          }
        />
        Include stairs
      </label>
      <p>
        Use the narrowest open space. Choose another section above to edit its
        sizes.
      </p>
    </section>
  );
}
export default function Planner({ start }: { start: Move | null }) {
  const ready = useReady();
  const [s, set] = useState(start ?? example),
    [notice, say] = useState(start ? "" : invalid),
    [link, show] = useState("");
  useEffect(() => {
    function back() {
      const v = readMove(linkParams(location.search));
      set(v ?? example);
      say(v ? "" : invalid);
      show("");
    }
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  function change(patch: Partial<Move>, replace = false) {
    const next = { ...s, ...patch },
      url = "?" + moveQuery(next);
    set(next);
    show("");
    say("");
    if (url === location.search) return;
    if (replace) history.replaceState(null, "", url);
    else history.pushState(null, "", url);
  }
  async function share() {
    const url = location.origin + location.pathname + "?" + moveQuery(s);
    say("");
    show("");
    if (navigator.share) {
      try {
        await navigator.share({ title: "Furniture fit", url });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      say("Move link copied.");
    } catch {
      show(url);
    }
  }
  const { result, route, common, local } = useMemo(() => {
    const route = routeStages(s);
    const result = inspect(s);
    const common = route.every((k) => result[k].clear)
      ? null
      : suggest(s, route);
    const local =
      common || result[s.stage].clear ? null : suggest(s, [s.stage]);
    return { result, route, common, local };
  }, [s]);
  const r = result[s.stage],
    pose = common ?? local;
  const count = route.filter((k) => result[k].clear).length;
  const liftOverSill = Number((s.threshold + 10).toFixed(4));
  const canRaise =
    s.stage === "door" &&
    s.threshold > 0 &&
    s.carry <= s.threshold &&
    liftOverSill <= limits("carry")[1] &&
    inspect({ ...s, carry: liftOverSill }).door.clear;
  const Flag = r.clear ? CircleCheck : CircleAlert;
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between">
          <Link href="/" aria-label="CompareBySize home">
            <strong>
              <i />
              CompareBy<span>Size</span>
            </strong>
          </Link>
          <button className="primary" disabled={!ready} onClick={share}>
            <Share2 />
            Share
          </button>
        </div>
      </header>
      <main className="moving wrap">
        <div className="mvHeading">
          <h1>Furniture fit simulator</h1>
          <div className="group" aria-label="Units">
            {(Object.keys(units) as Unit[]).map((unit) => (
              <button
                key={unit}
                disabled={!ready}
                aria-pressed={unit === s.unit}
                onClick={() => change({ unit })}
              >
                {unit}
              </button>
            ))}
          </div>
          <button
            disabled={!ready}
            aria-label="Reset move"
            onClick={() => change(example)}
          >
            <RotateCcw />
            <span>Reset</span>
          </button>
        </div>
        <noscript>
          Enable JavaScript to edit dimensions and play the path in 3D.
        </noscript>
        {notice && <p role="status">{notice}</p>}
        {link && (
          <label>
            Copy move link
            <input value={link} readOnly onFocus={(e) => e.target.select()} />
          </label>
        )}
        <fieldset className="mvGrid" disabled={!ready}>
          <div className="mvCard mvPreview" id="route">
            <div className="mvStations">
              {route.map((k) => {
                const Icon = stationIcons[k];
                return (
                  <button
                    key={k}
                    aria-pressed={s.stage === k}
                    onClick={() => change({ stage: k })}
                  >
                    <Icon />
                    <span>
                      {stations[k]}
                      <small data-status={verdict(result[k])}>
                        {verdict(result[k])}
                      </small>
                    </span>
                  </button>
                );
              })}
              {s.includeStairs === "no" && (
                <button
                  className="mvAdd"
                  onClick={() =>
                    change({ includeStairs: "yes", stage: "stairs" })
                  }
                >
                  <StairsArrowUpRight />
                  <span>+ Stairs</span>
                </button>
              )}
            </div>
            <Stage s={s} r={r} />
            <div
              className="mvResult"
              data-status={verdict(r)}
              aria-live="polite"
            >
              <Flag />
              <div>
                <b>
                  {r.clear
                    ? "Clear at this angle"
                    : r.worst.gap < 0
                      ? "Blocked on this path"
                      : r.uncertain
                        ? "Turn too close to verify"
                        : "Exact fit · no margin"}
                </b>
                <p>
                  {labels[r.worst.key]} · {gap(r.worst.gap, s.unit)}
                </p>
              </div>
              <a href="#measurements">Edit sizes</a>
            </div>
            {s.crew === "yes" && (
              <p className="mvKey">Dashed blue outline includes mover space.</p>
            )}
            {s.stage === "door" && s.threshold > 0 && (
              <p className="mvKey">
                Threshold {measure(s.threshold, s.unit)} · Carry height{" "}
                {measure(s.carry, s.unit)}
                {canRaise && (
                  <button onClick={() => change({ carry: liftOverSill })}>
                    Raise to {measure(liftOverSill, s.unit)}
                  </button>
                )}
              </p>
            )}
            <div className="mvAdvice">
              <Lightbulb />
              <div>
                <b>
                  {count} of {route.length} sections clear
                </b>
                <p>
                  {pose
                    ? common
                      ? "Try one position for all sections."
                      : "Try this section on its own."
                    : count === route.length
                      ? "Keep these angles for each section."
                      : "No shared preset fits with room to spare."}
                </p>
              </div>
              {pose && (
                <button onClick={() => change(pose)}>{describe(pose)}</button>
              )}
            </div>
          </div>
          <AnglesPanel {...{ s, change }} />
          <Measurements {...{ s, change, r }} />
          <section className="mvCard mvChecks">
            <h2>Clearance by section</h2>
            <p>
              Each section starts at the same angles. Gaps are total spare
              space.{" "}
              {s.crew === "yes"
                ? "Width and depth include your mover allowances."
                : "Enable Reserve mover space to include hands and people."}
            </p>
            <table aria-label="Clearance by section">
              <thead>
                <tr>
                  <th>Section</th>
                  <th>Limit</th>
                  <th>Space</th>
                </tr>
              </thead>
              <tbody>
                {route.map((k) =>
                  result[k].checks.map(({ key, gap: n }, i) => (
                    <tr key={key}>
                      {i === 0 && (
                        <th scope="rowgroup" rowSpan={result[k].checks.length}>
                          {stations[k]}
                        </th>
                      )}
                      <td>
                        {labels[key]}
                        {key === "bend" ? " ≈" : ""}
                      </td>
                      <td
                        data-status={
                          n < 0 ? "Blocked" : n > 0 ? "Clear" : "Exact fit"
                        }
                      >
                        {gap(n, s.unit)}
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
            <h2>How to read the path</h2>
            <p>
              The outline is a rigid box. Start end-on, rotate across the
              opening, tilt the length upward or roll onto a side. Set the pose
              before entry. Playback shows the entire attempt, even through a
              collision.
            </p>
            <p>
              Doors and elevators use a straight, centered approach. The load
              turns 90° along the outer hallway walls. Corner reserve estimates
              how much both hall widths could shrink together or need to grow.
            </p>
            <p>
              Allow space between sections to reposition. Other routes may work.
              Stairs use a continuous slope over the step edges and a level
              landing. The load keeps its tilt through the turn. The threshold
              is a raised strip between level floors. Mover space is a geometric
              allowance. Verify actual access, lifting ability and obstacles
              separately.
            </p>
            <nav>
              <a href={livingPath}>
                Living room <ArrowUpRight />
              </a>
              <a href={bedPath}>
                Compare beds <ArrowUpRight />
              </a>
            </nav>
          </section>
        </fieldset>
        <DeviceSave
          state={s}
          storageKey="cbs-moving"
          serialize={moveQuery}
          deserialize={decode}
          title={title}
          restore={(value) => {
            change(value);
            document.getElementById("route")?.scrollIntoView();
          }}
        />
      </main>
    </>
  );
}
