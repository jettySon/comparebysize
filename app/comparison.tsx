"use client";
import type { Calibration } from "./calibration-model";
import Simulator from "./simulator";
import { linkParams } from "./link-params";
import { useReady } from "./use-ready";
import { areaChange, magnitude } from "./tv-format";
import { standard } from "./studio-model";
import RoomPanel from "./room";
import PhotoPanel from "./photo";
import Saved from "./saved";
import { QRReceipt } from "./qr";
import { readQR } from "./qr-model";
import type { Entry } from "./saved-model";
import {
  returnLayout,
  resumeLiving,
  livingQuery,
  type Living,
} from "./living-model";
import {
  bedPath,
  heightPath,
  deskPath,
  livingPath,
  movingPath,
  cm,
  inches,
} from "./catalog";
import { changed, signal, observeJourney } from "./usage";
import {
  lazy,
  Suspense,
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  type ReactNode,
} from "react";
import {
  BedDouble,
  Truck,
  Sofa,
  MonitorCog,
  ScanLine,
  Share2,
  Box,
  Camera,
  RotateCcw,
  Plus,
  X,
  Layers,
  Columns2,
  AlignCenterVertical,
  AlignStartVertical,
  AlignEndHorizontal,
  MoveHorizontal,
  MoveVertical,
  Scaling,
  Info,
  ArrowRight,
  ArrowUp,
  Monitor,
} from "lucide-react";
import {
  encode,
  parse,
  valid,
  screen,
  difference,
  units,
  views,
  aligns,
  alignmentFor,
  type State,
  type Unit,
} from "./model";

const AR = lazy(() => import("./ar"));
const colors = ["#7348d9", "#1462ed", "#00816e", "#ba510a"];
const presets = [55, 65, 75, 85];
type TV = ReturnType<typeof screen> & { i: number };
function SizeAnswer({
  baseline,
  candidate,
  unit,
}: {
  baseline: TV;
  candidate: TV;
  unit: Unit;
}) {
  const { w, p } = difference(candidate, baseline);
  const width = Math.abs(w);
  const value =
    unit === "cm"
      ? inches(width) + " (" + cm(width) + ")"
      : (width / units[unit]).toFixed(1) + " " + unit;
  return (
    <p className="sizeAnswer">
      At 16:9, the {candidate.d}″ screen is{" "}
      <b>
        {value} {w > 0 ? "wider" : "narrower"}
      </b>{" "}
      and has{" "}
      <b>
        {magnitude(p)}% {p > 0 ? "more" : "less"} area
      </b>{" "}
      than the {baseline.d}″ screen.
    </p>
  );
}

function Diagram({
  items,
  s,
  measure,
}: {
  items: TV[];
  s: State;
  measure: (n: number) => string;
}) {
  const side = s.view === views[1];
  const sorted = [...items].sort((a, b) => b.d - a.d);
  const largest = sorted[0];
  const scale = Math.min(
    278 / largest.h,
    (608 - (side ? 20 * (items.length - 1) : 0)) /
      (side ? items.reduce((n, t) => n + t.w, 0) : largest.w),
  );
  const cursor =
    325 -
    (items.reduce((n, t) => n + t.w, 0) * scale + 20 * (items.length - 1)) / 2;
  const W = largest.w * scale,
    H = largest.h * scale;
  return (
    <svg
      className="diagram"
      viewBox="0 0 700 366"
      role="img"
      aria-label={
        items.map((t) => t.d + " inch").join(" versus ") + ", " + s.view
      }
    >
      {(side ? items : sorted).map((t, index) => {
        const w = t.w * scale,
          h = t.h * scale,
          c = colors[t.i];
        const x = side
          ? cursor +
            items.slice(0, index).reduce((n, v) => n + v.w * scale + 20, 0)
          : 325 - (s.align === "Left" ? W : w) / 2;
        const y = 202 + (s.align === "Bottom" ? H / 2 - h : -h / 2);
        const main = t.i === s.base;
        const center = side || index === items.length - 1;
        const label = center && w > (String(t.d).length > 3 ? 155 : 105);
        return (
          <g key={t.i} transform={`translate(${x} ${y})`} fill={c}>
            <rect
              width={w}
              height={h}
              rx="4"
              fill={c}
              fillOpacity=".115"
              stroke={c}
              strokeWidth="3"
              strokeDasharray={main ? "10 6" : undefined}
            />
            {label && (
              <path
                d={`M9 ${h - 9} L${w - 9} 9`}
                stroke={c}
                opacity=".55"
                strokeDasharray="6 5"
                strokeWidth="2"
              />
            )}
            {label && (
              <g transform={`translate(${w / 2} ${h / 2})`}>
                <rect
                  x="-50"
                  y="-24"
                  width="100"
                  height="48"
                  rx="12"
                  fill="white"
                />
                <text y="12" fontSize={String(t.d).length > 3 ? 21 : 34}>
                  {t.d}″
                </text>
              </g>
            )}
          </g>
        );
      })}
      {!side &&
        items.length === 2 &&
        H * (1 - sorted[1].d / largest.d) > 35 && (
          <g
            fill={colors[largest.i]}
            transform={`translate(${325 + W / 2 - 39} ${201 - H / 2})`}
          >
            <rect x="-39" width="78" height="32" rx="4" />
            <text
              y="23"
              fontSize={String(largest.d).length > 3 ? 15 : 21}
              fill="white"
            >
              {largest.d}″
            </text>
          </g>
        )}
      {!side && (
        <g
          fill="#445371"
          className="dimensions"
          fontSize="18"
          transform={`translate(${325 - W / 2} ${202 - H / 2})`}
        >
          <path
            stroke="currentColor"
            d={`M0 -16v-16m0 8H${W}m0 -8v16 M${W + 16} 0h16m-8 0V${H}m8 0h-16`}
          />
          <text x={W / 2} y="-34">
            {measure(largest.w)}
          </text>
          <text transform={`translate(${W + 46} ${H / 2}) rotate(90)`}>
            {measure(largest.h)}
          </text>
        </g>
      )}
    </svg>
  );
}
function SizeInput({
  value,
  others,
  save,
}: {
  value: number;
  others: number[];
  save: (v: number) => void;
}) {
  const [draft, set] = useState(String(value));
  const error = !valid(draft)
    ? "Enter 1–300 inches, up to two decimal places."
    : others.includes(+draft)
      ? "This size is already selected."
      : "";
  return (
    <>
      <label>
        <input
          aria-label={"Diagonal in inches, " + value + " inch TV"}
          inputMode="decimal"
          value={draft}
          onFocus={(e) => e.target.select()}
          onChange={(e) => set(e.target.value.replace(",", "."))}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") set(String(value));
          }}
          onBlur={() => {
            if (!error) {
              save(+draft);
              set(String(+draft));
            }
          }}
        />
        in
      </label>
      {error && <small role="alert">{error}</small>}
    </>
  );
}
const invalid = "Invalid comparison link. Showing the default sizes.";
export default function Comparison({
  start,
  defaults,
  guide,
  lab,
}: {
  start: State | null;
  defaults: State;
  guide?: ReactNode;
  lab: boolean;
}) {
  const ready = useReady();
  const preset = !!guide;
  const preview = useRef<HTMLElement>(null);
  const viewsNav = useRef<HTMLElement>(null);
  const [s, set] = useState(start ?? defaults);
  const [layout, remember] = useState<Living | null>(null);
  const [incoming, receive] = useState<Entry | null>(null);
  const focusRestoredView = useRef(false);
  // Move focus in the restore commit, before another keyboard action can run.
  useLayoutEffect(() => {
    if (!focusRestoredView.current) return;
    focusRestoredView.current = false;
    const active = viewsNav.current?.querySelector<HTMLButtonElement>(
      'button[aria-pressed="true"]',
    );
    active?.focus({ preventScroll: true });
    viewsNav.current?.scrollIntoView({ block: "start" });
  }, [s]);
  const [ar, setAR] = useState(false);
  const [calibration, calibrate] = useState<Calibration | null>(null);
  const [notice, msg] = useState(start ? "" : invalid);
  const [nearSizes, setNearSizes] = useState(false);
  const [manual, link] = useState("");
  useEffect(() => (lab ? observeJourney() : undefined), [lab]);
  useEffect(() => {
    function restore() {
      const params = linkParams(location.search);
      const scan = !params.size && location.hash.startsWith("#qr=");
      const entry = scan ? readQR("tv", location.hash) : null;
      receive(entry);
      const state =
        scan && !entry
          ? null
          : parse(entry?.query ?? params.toString(), defaults);
      remember(state ? returnLayout(location.hash) : null);
      set(state ?? defaults);
      setNearSizes(false);
      msg(state ? "" : invalid);
      link("");
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [defaults]);
  function change(p: Partial<State>, track = true) {
    const next = { ...s, ...p };
    next.align = alignmentFor(next.view, next.align);
    if (!track) next.studio = p.studio;
    if (next.studio && !next.sizes.includes(next.studio.tv))
      next.studio = { ...next.studio, tv: next.sizes[next.base] };
    if (next.studio && p.distance && next.studio.depth < p.distance + 800)
      next.studio = {
        ...next.studio,
        depth: Math.min(10000, Math.ceil(p.distance + 800)),
      };
    set(next);
    msg("");
    link("");
    const action = changed(s, next);
    if (!action && track) return;
    if (track && action) signal(lab, action);
    receive(null);
    if (!track) remember(null);
    const fragment = track && layout ? "#living=" + livingQuery(layout) : "";
    history.pushState(
      null,
      "",
      !track && p === defaults
        ? location.pathname
        : "?" + encode(next) + fragment,
    );
  }
  async function share(fromSizes = false) {
    setNearSizes(fromSizes);
    link("");
    const url = location.origin + location.pathname + "?" + encode(s);
    msg("");
    try {
      if (navigator.share) {
        await navigator.share({
          url,
          title: s.sizes.join(" vs ") + " inch TV | CompareBySize",
        });
        signal(lab, "share_succeeded");
        return;
      }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      signal(lab, "share_succeeded");
      msg("Comparison link copied!");
    } catch {
      link(url);
    }
  }
  const feedback = (
    <>
      {notice && <p role="status">{notice}</p>}
      {manual && (
        <label className="copyComparison">
          Copy comparison link
          <input readOnly value={manual} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  );
  const livingLink = layout
    ? livingPath + "?" + livingQuery(resumeLiving(layout, s))
    : !preset && encode({ ...defaults, ...s }) === encode(defaults)
      ? livingPath
      : livingPath + "?" + encode(s);
  const { sizes, base, unit } = s;
  const sim = s.studio && s.studio.camera !== "flat";
  const items = sizes.map((d, i) => ({ ...screen(d), i }));
  const ref = items[base];
  const measure = (n: number) => magnitude(n / units[unit]) + " " + unit;
  const alignments = aligns.filter((a) => alignmentFor(s.view, a) === a);
  const showOriginalGuide =
    sizes.join() === defaults.sizes.join() &&
    base === defaults.base &&
    s.wall === defaults.wall &&
    s.distance === defaults.distance &&
    s.studio?.mount !== "stand";
  const icons = [
    Layers,
    Columns2,
    AlignCenterVertical,
    AlignEndHorizontal,
    AlignStartVertical,
  ];
  return (
    <>
      <header>
        <div className="wrap flex justify-between items-center">
          <strong>
            <i />
            CompareBy<span>Size</span>
          </strong>
          <noscript>Enable JavaScript to edit and share.</noscript>
          <button
            aria-label="Share comparison"
            className="primary"
            aria-disabled={!ready}
            onClick={() => share()}
          >
            <Share2 />
            {ready ? (
              <>
                Share<span> comparison</span>
              </>
            ) : (
              "Loading…"
            )}
          </button>
        </div>
      </header>
      <main className="wrap" aria-busy={!ready}>
        {incoming && (
          <QRReceipt
            kind="tv"
            entry={incoming}
            key={incoming.name + incoming.query}
            dismiss={() => {
              history.replaceState(null, "", "?" + incoming.query);
              receive(null);
            }}
          />
        )}
        {(!nearSizes || sim) && feedback}
        <div className="title flex justify-between items-center">
          <h1>
            {preset && sizes.length === 2
              ? sizes.join(" vs ") + " inch TV"
              : "TV size comparison"}
          </h1>
          <button disabled={!ready} onClick={() => change(defaults, false)}>
            <RotateCcw />
            Reset
          </button>
        </div>
        {preset &&
          sizes.length === 2 &&
          sizes.includes(55) &&
          sizes.includes(65) && (
            <SizeAnswer
              baseline={ref}
              candidate={items[1 - base]}
              unit={unit}
            />
          )}
        <fieldset className="contents" disabled={!ready}>
          <nav ref={viewsNav} className="modeTabs" aria-label="Compare views">
            <button
              aria-label="2D compare"
              aria-pressed={!sim}
              onClick={() => {
                if (sim && s.studio)
                  change({ studio: { ...s.studio, camera: "flat" } });
              }}
            >
              <Monitor />
              <span>
                2D<span className="longModeLabel"> compare</span>
              </span>
            </button>
            <button
              aria-pressed={!!sim}
              onClick={() => {
                if (!sim)
                  change({
                    studio: s.studio
                      ? { ...s.studio, camera: "sofa" }
                      : standard(ref.d, s.distance),
                  });
              }}
            >
              <Box />
              3D room
            </button>
            <button
              onClick={() => {
                const section = document.getElementById("photo");
                section?.focus({ preventScroll: true });
                section?.scrollIntoView();
              }}
            >
              <Camera />
              My photo
            </button>
            <button aria-haspopup="dialog" onClick={() => setAR(true)}>
              <ScanLine /> Wall AR
            </button>
            <a
              className="deskLink sofaLink"
              href={livingLink}
              aria-label="Living room planner"
            >
              <Sofa /> <span>Living room</span>
              <span>Sofas</span>
            </a>
            <a
              className="deskLink"
              href={deskPath}
              aria-label="Dual monitor desk calculator"
            >
              <MonitorCog /> <span>Dual monitors</span>
              <span>Desk</span>
            </a>
            <a
              className="deskLink bedLink"
              href={bedPath}
              aria-label="Bed size comparison"
            >
              <BedDouble /> Beds
            </a>
            <a
              className="deskLink bedLink"
              href={movingPath}
              aria-label="Furniture fit simulator"
            >
              <Truck /> Moving
            </a>
          </nav>
          {ar && (
            <Suspense fallback={<p role="status">Loading wall preview…</p>}>
              <AR
                sizes={[...new Set([...sizes, ...presets])].sort(
                  (a, b) => a - b,
                )}
                initial={sim ? s.studio!.tv : ref.d}
                unit={unit}
                close={() => setAR(false)}
              />
            </Suspense>
          )}
          {sim ? (
            <Simulator
              state={s}
              change={change}
              device={calibration}
              calibrate={calibrate}
            />
          ) : (
            <div className="workspace">
              <section className="controls">
                <h2>
                  <Monitor />
                  TV sizes
                </h2>
                {items.map(({ d, i }) => (
                  <div
                    className="editor"
                    key={i}
                    style={{ "--tone": colors[i] } as React.CSSProperties}
                  >
                    <div className="flex items-center gap-2">
                      <b />{" "}
                      <button
                        className="base"
                        aria-label={"Set " + d + " inch as baseline"}
                        aria-pressed={base === i}
                        onClick={() => change({ base: i })}
                      >
                        {base === i ? "Baseline" : "Set as baseline"}
                      </button>
                      {items.length > 2 && (
                        <button
                          aria-label={"Remove " + d + " inch"}
                          onClick={() =>
                            change({
                              sizes: sizes.filter((v) => v !== d),
                              base: base === i ? 0 : base > i ? base - 1 : base,
                            })
                          }
                        >
                          <X />
                        </button>
                      )}
                      <SizeInput
                        key={d + "-" + encode(s)}
                        value={d}
                        others={sizes.filter((v) => v !== d)}
                        save={(v) => {
                          if (v !== d)
                            change({
                              sizes: sizes.map((n) => (n === d ? v : n)),
                            });
                        }}
                      />
                    </div>
                    <div className="chips">
                      {presets.map((v) => (
                        <button
                          key={v}
                          disabled={sizes.includes(v) && v !== d}
                          aria-pressed={v === d}
                          onClick={() =>
                            change({
                              sizes: sizes.map((n) => (n === d ? v : n)),
                            })
                          }
                        >
                          {v}″
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                {items.length < 4 && (
                  <button
                    className="add"
                    onClick={() =>
                      change({
                        sizes: [
                          ...sizes,
                          presets.find((v) => !sizes.includes(v))!,
                        ],
                      })
                    }
                  >
                    <Plus />
                    Add TV
                  </button>
                )}
                <div className="units">
                  Units
                  <div className="group">
                    {Object.keys(units).map((u) => (
                      <button
                        key={u}
                        aria-pressed={unit === u}
                        onClick={() => change({ unit: u as Unit })}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sizeActions">
                  <button
                    onClick={() => {
                      preview.current?.focus({ preventScroll: true });
                      preview.current?.scrollIntoView({ block: "start" });
                    }}
                  >
                    <ArrowUp /> View results
                  </button>
                  <button className="primary" onClick={() => share(true)}>
                    <Share2 /> Share
                  </button>
                </div>
                {nearSizes && feedback}
              </section>
              <section
                ref={preview}
                tabIndex={-1}
                className="preview"
                aria-label="TV size diagram"
              >
                <div className="toolbar">
                  {[views, alignments].map((list, j) => (
                    <div className="group" key={j}>
                      {list.map((v, k) => {
                        const Icon = icons[k + 2 * j];
                        return (
                          <button
                            key={v}
                            title={v}
                            aria-label={v}
                            aria-pressed={v === (j ? s.align : s.view)}
                            onClick={() =>
                              change(j ? { align: v } : { view: v })
                            }
                          >
                            <Icon />
                            {!j && v}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
                <Diagram items={items} s={s} measure={measure} />
                <div className="legend">
                  {items.map((t) => (
                    <span key={t.i}>
                      <em
                        style={{
                          borderColor: colors[t.i],
                          borderStyle: t.i === base ? "dashed" : "solid",
                        }}
                      />
                      {t.d}″ {t.i === base ? "baseline" : "TV"}
                    </span>
                  ))}
                </div>
              </section>
            </div>
          )}
        </fieldset>
        <section className="results" aria-live="polite">
          {items
            .filter((t) => t !== ref)
            .map((t) => {
              const { p, w, h } = difference(t, ref);
              return (
                <div className="summary" key={t.i}>
                  <h2>
                    {ref.d}″ <ArrowRight /> {t.d}″
                  </h2>
                  {[Scaling, MoveHorizontal, MoveVertical].map((Icon, i) => (
                    <div key={i}>
                      <Icon />
                      <div>
                        <strong>
                          {i
                            ? measure(Math.abs(i === 1 ? w : h))
                            : magnitude(p) + "%"}
                        </strong>
                        {
                          (p > 0
                            ? ["more screen area", "wider", "taller"]
                            : ["less screen area", "narrower", "shorter"])[i]
                        }
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
        </section>
        <Saved
          state={s}
          restore={(v) => {
            focusRestoredView.current = true;
            change(v, false);
          }}
        />
        <fieldset className="contents" disabled={!ready}>
          <PhotoPanel lab={lab} sizes={sizes} baseline={ref.d} />
          <RoomPanel state={s} change={change} colors={colors} />
        </fieldset>
        <h2>Screen dimensions</h2>
        <table>
          <thead>
            <tr>
              {["TV", "Width", "Height", "Area vs " + ref.d + "″"].map((v) => (
                <th key={v}>{v}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((t) => (
              <tr key={t.i}>
                <th style={{ color: colors[t.i] }}>{t.d}″</th>
                <td>{measure(t.w)}</td>
                <td>{measure(t.h)}</td>
                <td>
                  {t === ref ? "Baseline" : areaChange(difference(t, ref).p)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {lab && (
          <aside className="adSpace" aria-label="Advertisement test space" />
        )}
        <p>
          <Info />
          16:9 screens only. Frames, stands and mounting clearance are excluded.
        </p>
        <a className="inline-flex min-h-11 items-center text-blue-700 underline" href={heightPath+"?object=tv&tv="+ref.d}>Compare the {ref.d}″ TV with your height</a>
      </main>
      {guide && (
        <div className="wrap reading">
          {showOriginalGuide ? (
            guide
          ) : (
            <article>
              <h2>How far will the screen edges move?</h2>
              <p>
                With the centers aligned, compare each 16:9 screen with your{" "}
                {ref.d}″ baseline. Measurements exclude frames and stands.
              </p>
              {items
                .filter((t) => t !== ref)
                .map((t) => {
                  const { w, h, p } = difference(t, ref);
                  return (
                    <div key={t.d}>
                      <h3>
                        {ref.d}″ vs {t.d}″ TV
                      </h3>
                      <p>
                        The {t.d}″ screen measures {measure(t.w)} ×{" "}
                        {measure(t.h)} and has {magnitude(p)}%{" "}
                        {p > 0 ? "more" : "less"} area. Its edges move{" "}
                        {w > 0 ? "out" : "in"} by {measure(w / 2)} on each side
                        and {measure(h / 2)} at the top and bottom.
                      </p>
                    </div>
                  );
                })}
            </article>
          )}
        </div>
      )}
    </>
  );
}
