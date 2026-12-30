"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeftRight, Link2, RotateCcw } from "lucide-react";
import { tirePath } from "../catalog";
import { units } from "../model";
import { useReady } from "../use-ready";
import {
  compareTires,
  initialTires,
  parseTire,
  speedAt,
  swapTires,
  tireCode,
  tireQuery,
  validField,
  type TireSetup,
  type Wheel,
} from "../tire-model";
import { Drawing } from "./drawing";

const presets = [
  "195/65R15",
  "205/55R16",
  "215/55R17",
  "225/45R17",
  "235/40R18",
  "245/40R18",
  "255/35R19",
  "265/70R17",
  "275/55R20",
];
const types = ["current", "candidate"] as const;
const names = { current: "Current", candidate: "Candidate" };
const hints = {
  code: "Use 225/45R17 format (100–455 mm, 20–100%, 8–32 in)",
  widthIn: "Use 3–20 in",
  offset: "Use −150 to 150 mm (integer)",
  speed: "Use 0–600",
};
const number = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
  useGrouping: false,
});
function fmt(n: number, signed = false) {
  if (Math.abs(n) < 1e-9) return "0";
  return (
    (n < 0 ? "−" : signed ? "+" : "") +
    (Math.abs(n) < 0.01 ? "<0.01" : number.format(Math.abs(n)))
  );
}
function Input({
  label,
  value,
  kind,
  update,
}: {
  label: string;
  value: string;
  kind: keyof typeof hints;
  update: (text: string) => void;
}) {
  const [draft, set] = useState<string | null>(null);
  const raw = draft ?? value;
  const valid =
    draft === null ||
    (kind === "code" ? !!parseTire(raw) : validField(kind, raw));
  return (
    <div className="tyInput">
      <label>
        {label}
        <input
          aria-label={label}
          value={raw}
          autoComplete="off"
          spellCheck={false}
          inputMode={kind === "code" || kind === "offset" ? "text" : "decimal"}
          aria-invalid={!valid}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const v =
              kind === "code"
                ? e.target.value
                : e.target.value.replace(",", ".");
            set(v);
            if (kind === "code" ? parseTire(v) : validField(kind, v)) update(v);
          }}
          onBlur={() => {
            if (valid) set(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") set(null);
          }}
        />
      </label>
      {!valid && (
        <small role="alert">
          {hints[kind]}. Using {value}.
        </small>
      )}
    </div>
  );
}

export default function Calculator({ start }: { start: TireSetup | null }) {
  const ready = useReady();
  const [s, set] = useState(start ?? initialTires);
  const [revision, clear] = useState(0);
  const [notice, say] = useState(
    start ? "" : "Invalid comparison link. Showing the default tire sizes.",
  );
  const [manual, show] = useState("");
  function update(next: TireSetup, reset = false) {
    set(next);
    say("");
    show("");
    history.replaceState(null, "", reset ? tirePath : "?" + tireQuery(next));
  }
  function change(patch: Partial<TireSetup>) {
    update({ ...s, ...patch });
  }
  function replace(next: TireSetup, reset = false) {
    clear(revision + 1);
    update(next, reset);
  }
  async function copy() {
    const url = location.origin + tirePath + "?" + tireQuery(s);
    try {
      await navigator.clipboard.writeText(url);
      say("Comparison link copied.");
    } catch {
      show(url);
      say("Copy the comparison link below.");
    }
  }
  const r = compareTires(s);
  const speedUnit = s.display === "mph" ? "mph" : "km/h";
  const length = (mm: number, sign = false) =>
    fmt(mm / units[s.unit], sign) + " " + s.unit;
  const percent = fmt(r.percent, true) + "%";
  const rows = [
    ["Section width", r.a.width, r.b.width],
    ["Sidewall height", r.a.sidewall, r.b.sidewall],
    ["Wheel diameter", r.a.rim, r.b.rim],
    ["Overall diameter", r.a.diameter, r.b.diameter],
    ["Circumference", r.a.circumference, r.b.circumference],
    ["Radius", r.a.diameter / 2, r.b.diameter / 2],
  ] as const;
  function editWheel(index: number, key: keyof Wheel, v: string) {
    if (!s.wheels) return;
    const pair: [Wheel, Wheel] = [...s.wheels];
    pair[index] = { ...pair[index], [key]: Number(v) };
    change({ wheels: pair });
  }
  return (
    <main className="wrap tires">
      <div className="tyBar">
        <Link href="/">
          <i />
          CompareBy<span>Size</span>
        </Link>
        <button disabled={!ready} onClick={() => replace(initialTires, true)}>
          <RotateCcw />
          Reset
        </button>
        <button className="primary" disabled={!ready} onClick={copy}>
          <Link2 />
          Copy link
        </button>
      </div>
      <div role="status">{notice}</div>
      {manual && (
        <input
          aria-label="Comparison link"
          readOnly
          value={manual}
          onFocus={(e) => e.target.select()}
        />
      )}
      <h1>Tire size comparison</h1>
      <p>
        Enter the size on each sidewall to see how a change affects your wheels,
        speedometer and ride height.
      </p>
      <fieldset className="tyGrid" disabled={!ready}>
        <section className="tySetup" aria-label="Tire sizes">
          <div className="tyBar">
            <h2>Tire sizes</h2>
            <button onClick={() => replace(swapTires(s))}>
              <ArrowLeftRight />
              Swap
            </button>
          </div>
          <div className="tyPair" key={revision}>
            {types.map((t) => (
              <div className={"tySize " + t} key={t}>
                <Input
                  kind="code"
                  label={names[t] + " tire"}
                  value={tireCode(s[t])}
                  update={(v) => change({ [t]: parseTire(v)! })}
                />
                <select
                  aria-label={names[t] + " preset"}
                  value=""
                  onChange={(e) =>
                    replace({ ...s, [t]: parseTire(e.target.value)! })
                  }
                >
                  <option value="" disabled>
                    Choose preset
                  </option>
                  {presets.map((code) => (
                    <option key={code}>{code}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <p>
            Width in mm / aspect ratio (%) R wheel diameter in inches. Metric
            radial sizes only.
          </p>
          <details className="tyExtra" open={!!s.wheels}>
            <summary>Wheel width &amp; offset</summary>
            <p>
              These values are separate from the tire code. Use your wheel
              specifications.
            </p>
            <button
              aria-pressed={!!s.wheels}
              onClick={() =>
                change({
                  wheels: s.wheels
                    ? undefined
                    : [
                        { widthIn: 7.5, offset: 45 },
                        { widthIn: 8, offset: 40 },
                      ],
                })
              }
            >
              {s.wheels ? "Remove wheel inputs" : "Start with example wheels"}
            </button>
            {s.wheels && r.wheel && (
              <>
                <div className="tyPair" key={revision}>
                  {s.wheels.map((w, i) => (
                    <div key={i}>
                      <Input
                        kind="widthIn"
                        label={names[types[i]] + " width (in)"}
                        value={String(w.widthIn)}
                        update={(v) => editWheel(i, "widthIn", v)}
                      />
                      <Input
                        kind="offset"
                        label={names[types[i]] + " ET (mm)"}
                        value={String(w.offset)}
                        update={(v) => editWheel(i, "offset", v)}
                      />
                    </div>
                  ))}
                </div>
                <p aria-live="polite">
                  Outer extension {length(r.wheel.outer, true)} · Inner
                  extension {length(r.wheel.inner, true)}.
                </p>
                <p>
                  Positive means farther toward the fender (outer) or suspension
                  (inner). Based on nominal rim width and offset from the same
                  hub face. Excludes lips, spacers and tire bulge.
                </p>
              </>
            )}
          </details>
        </section>
        <section className="tyChart">
          <div className="tyBar">
            <div className="tySwitch">
              {(["side", "overlay"] as const).map((v) => (
                <button
                  key={v}
                  aria-pressed={s.view === v}
                  onClick={() => change({ view: v })}
                >
                  {v === "side" ? "Side by side" : "Overlay"}
                </button>
              ))}
            </div>
            <div className="tySwitch">
              {(["mm", "in"] as const).map((unit) => (
                <button
                  key={unit}
                  aria-pressed={s.unit === unit}
                  onClick={() => change({ unit })}
                >
                  {unit}
                </button>
              ))}
            </div>
          </div>
          <div className="tyPair">
            {types.map((t) => (
              <div key={t} className={"tyKey " + t}>
                {names[t]}
                <span>{tireCode(s[t])}</span>
              </div>
            ))}
          </div>
          <Drawing result={r} overlay={s.view === "overlay"} />
          <div className="tyFacts" aria-live="polite">
            <div>
              Diameter<output>{percent}</output>
            </div>
            <div>
              Width<output>{length(r.b.width - r.a.width, true)}</output>
            </div>
            <div>
              Ride height<output>{length(r.ride, true)}</output>
            </div>
          </div>
          <p>
            {r.ride === 0
              ? "Both tires have the same nominal diameter."
              : `The candidate would ${r.ride > 0 ? "raise" : "lower"} the vehicle by about ${length(Math.abs(r.ride))}.`}{" "}
            Estimate assumes all four tires change, with equal deflection and
            unchanged suspension.
          </p>
          <p>
            {s.view === "overlay"
              ? "Axles aligned. Solid lines show current dimensions and dashed lines show the candidate."
              : "Side and front profiles at the same scale. Wheel spokes and tread are illustrative."}
          </p>
        </section>
        <section className="tySpeed">
          <div className="tyBar">
            <h2>Speedometer error</h2>
            <div className="tySwitch">
              {(["mph", "kmh"] as const).map((display) => (
                <button
                  key={display}
                  aria-pressed={s.display === display}
                  onClick={() => change({ display })}
                >
                  {display === "kmh" ? "km/h" : "mph"}
                </button>
              ))}
            </div>
          </div>
          <div className="tyPair">
            <Input
              key={s.display + revision}
              kind="speed"
              label={"Indicated (" + speedUnit + ")"}
              value={String(+r.indicated.toFixed(2))}
              update={(v) => change({ speed: +v, entered: s.display })}
            />
            <div className="tyActual">
              Estimated speed
              <output aria-live="polite">
                {fmt(r.actual)} {speedUnit}
              </output>
            </div>
          </div>
          <p className="tyError">
            {r.difference === 0
              ? "No speed difference at this reading."
              : `Estimated road speed is ${fmt(Math.abs(r.difference))} ${speedUnit} ${r.difference > 0 ? "higher" : "lower"} than indicated.`}
          </p>
          <p>
            Assumes the speedometer was accurate with the current tires and is
            not recalibrated. Actual rolling distance varies with load,
            pressure, wear and tire design.
          </p>
        </section>
        <section className="tyTable">
          <h2>Tire &amp; wheel dimensions</h2>
          <table aria-label="Tire dimensions">
            <thead>
              <tr>
                <th>Size ({s.unit})</th>
                <th>Current</th>
                <th>Candidate</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([title, a, b]) => (
                <tr key={title}>
                  <th scope="row">{title}</th>
                  <td>{fmt(a / units[s.unit])}</td>
                  <td>{fmt(b / units[s.unit])}</td>
                  <td>{fmt((b - a) / units[s.unit], true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="tyReadings">
          <h2>Speed at common readings</h2>
          <table aria-label="Speedometer comparison">
            <thead>
              <tr>
                <th>Indicated ({speedUnit})</th>
                <th>Estimated</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {(s.display === "mph"
                ? [20, 30, 50, 60, 70]
                : [30, 50, 80, 100, 120]
              ).map((v) => {
                const { actual, difference } = speedAt(v, r.ratio);
                return (
                  <tr key={v}>
                    <th scope="row">{v}</th>
                    <td>{fmt(actual)}</td>
                    <td>{fmt(difference, true)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </fieldset>
      <article>
        <h2>How to read a tire size</h2>
        <p>
          In {tireCode(s.current)}, {s.current.width} is the nominal section
          width in millimeters. The sidewall is {s.current.aspect}% of that
          width ({length(r.a.sidewall)}). R means radial construction. The last
          number is the {s.current.rim}-inch wheel diameter.
        </p>
        <h2>How does tire size affect the speedometer?</h2>
        <p>
          Add twice the sidewall height to the rim diameter to get overall
          diameter. Multiply by π for nominal circumference. At the same wheel
          speed, multiply the indicated speed by the candidate diameter divided
          by the current diameter. Ride height changes by half the diameter
          difference.
        </p>
        <h2>Can I install a different wheel size?</h2>
        <p>
          {s.current.rim !== s.candidate.rim
            ? "These tires require different rim diameters. "
            : ""}
          This calculator compares geometry only. Check vehicle-approved sizes,
          load and speed ratings, rim compatibility, bolt pattern and clearance
          before changing tires or wheels.
        </p>
        <div className="tySources">
          <a href="https://www.michelinman.com/auto/auto-tips-and-advice/tires-101/tire-markings-explained">
            Michelin tire markings
          </a>
          <a href="https://www.nhtsa.gov/vehicle-safety/tires">
            NHTSA tire guidance
          </a>
          <a href="https://www.tirerack.com/upgrade-garage/how-do-i-check-my-tire-specs">
            Tire Rack specifications
          </a>
        </div>
      </article>
    </main>
  );
}
