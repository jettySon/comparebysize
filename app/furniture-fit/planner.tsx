"use client";
import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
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
} from "lucide-react";
import {
  example,
  items,
  level,
  limits,
  frame,
  stages,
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
import { Stage } from "./stage";

const subscribe = () => () => {};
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
const stations = { door: "Doorway", hall: "Hallway", lift: "Elevator" };
const stationIcons = {
  door: DoorOpen,
  hall: CornerUpRight,
  lift: MoveVertical,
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
              onClick={() => change({ kind, ...items[kind], ...level })}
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
        <h2>{stations[s.stage]} sizes</h2>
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
      {s.stage === "door"
        ? fields("doorWidth", "doorHeight")
        : s.stage === "hall"
          ? s.turn === "straight"
            ? fields("hallWidth", "ceiling")
            : fields("hallWidth", "exitWidth", "ceiling")
          : fields(
              "liftDoor",
              "liftHeight",
              "carWidth",
              "carDepth",
              "carHeight",
            )}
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
      <p>
        Use the narrowest open space. Choose another section above to edit its
        sizes.
      </p>
    </section>
  );
}
export default function Planner({ start }: { start: Move | null }) {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [s, set] = useState(start ?? example),
    [notice, say] = useState(start ? "" : invalid),
    [link, show] = useState("");
  useEffect(() => {
    function back() {
      const v = readMove(new URLSearchParams(location.search));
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
    const route = stages.filter((k) => k !== "lift" || s.elevator === "yes");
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
              space, before allowing room for hands.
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
              Check stairs, thresholds, hands and real-world clearance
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
