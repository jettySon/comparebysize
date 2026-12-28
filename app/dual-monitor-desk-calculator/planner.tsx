"use client";
import Density from "./density";
import { linkParams } from "../link-params";
import { useReady } from "../use-ready";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import {
  Camera,
  ImagePlus,
  Box,
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  CircleAlert,
  Monitor as Display,
  PanelsTopLeft,
  RotateCcw,
  Share2,
} from "lucide-react";
import { bedPath } from "../catalog";
import { units, type Unit } from "../model";
import {
  defaultDesk,
  deskQuery,
  layout,
  limits,
  ratios,
  readDesk,
  readSavedDesk,
  type Desk,
  type Monitor,
} from "../desk-model";
import Drawing from "./drawing";
import { DeviceSave } from "../saved";
import { deskTitle, type Entry } from "../saved-model";
import { QRReceipt } from "../qr";
import { readQR } from "../qr-model";
import CalibrationPanel, { useDisplay } from "../calibration";
import { sameDisplay, type Calibration } from "../calibration-model";
import { is3D } from "./camera";
import { PairButtons, SeatView, SeatSettings } from "./seat";

const DeskPreview = dynamic(() => import("./desk-ar"), { ssr: false });
type Property = keyof typeof limits;
function Field({
  name,
  prop,
  value,
  unit,
  onChange,
}: {
  name: string;
  prop: Property;
  value: number;
  unit: Unit;
  onChange: (value: number) => void;
}) {
  const diagonal = prop === "diagonal";
  const factor = diagonal ? 1 : units[unit];
  const [min, max] = limits[prop];
  const display = String(+(value / factor).toFixed(3));
  const [draft, edit] = useState<string | null>(null);
  const raw = draft ?? display;
  const next = Number(raw) * factor;
  const valid =
    draft === null ||
    (/^\d{1,5}(\.\d{0,3})?$/.test(raw) && next >= min && next <= max);
  return (
    <div>
      <label className="deskField">
        {name}
        <span>
          <input
            aria-label={name}
            value={raw}
            inputMode="decimal"
            aria-invalid={!valid}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => edit(e.target.value.replace(",", "."))}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") edit(null);
            }}
            onBlur={() => {
              if (valid && draft !== null) {
                if (raw !== display) onChange(+next.toFixed(6));
                edit(null);
              }
            }}
          />
          {diagonal ? "in" : unit}
        </span>
      </label>
      {!valid && (
        <small role="alert">
          Enter {Math.ceil((min / factor) * 1000) / 1000}–
          {Math.floor((max / factor) * 1000) / 1000} (up to 3 decimals). Using{" "}
          {display}.
        </small>
      )}
    </div>
  );
}

function useDeskHistory() {
  const pending = useRef<{ timer: number; url: string } | null>(null);
  function flushDrag() {
    if (!pending.current) return;
    window.clearTimeout(pending.current.timer);
    history.replaceState(null, "", pending.current.url);
    pending.current = null;
  }
  useEffect(() => {
    function cancelDrag() {
      window.clearTimeout(pending.current?.timer);
      pending.current = null;
    }
    window.addEventListener("popstate", cancelDrag);
    window.addEventListener("pagehide", flushDrag);
    return () => {
      cancelDrag();
      window.removeEventListener("popstate", cancelDrag);
      window.removeEventListener("pagehide", flushDrag);
    };
  }, []);
  return function write(url: string, replace: boolean, changed: boolean) {
    // Keep the scene live, but coalesce continuous pointer/slider events
    // into one history write on mobile browsers.
    if (replace) {
      window.clearTimeout(pending.current?.timer);
      pending.current = { url, timer: window.setTimeout(flushDrag, 150) };
    } else {
      flushDrag();
      if (changed) history.pushState(null, "", url);
    }
  };
}

const sides = ["left", "right"] as const;
type Side = (typeof sides)[number];
const names = { desk: "Desk", left: "Left", right: "Right", seat: "Seat" };
export default function Planner({ start }: { start: Desk | null }) {
  const ready = useReady();
  const [preview, openPreview] = useState<"photo" | "ar" | null>(null);
  const [desk, set] = useState(start ?? defaultDesk);
  const [incoming, receive] = useState<Entry | null>(null);
  const writeHistory = useDeskHistory();
  // Device measurements live only on this page, outside the shareable Desk.
  const [device, calibrate] = useState<Calibration | null>(null);
  const display = useDisplay();
  const matched =
    device && sameDisplay(device.display, display) ? device : null;
  const three = is3D(desk.view);
  const [tab, select] = useState<"desk" | Side | "seat">(
    three ? "seat" : "desk",
  );
  const [revision, clearDrafts] = useState(0);
  const [manual, link] = useState("");
  const [notice, say] = useState(
    start ? "" : "Invalid link. Showing the default desk.",
  );
  const result = layout(desk);
  const { unit, left, right } = desk;
  const measure = (n: number) => {
    const v = Math.abs(n) / units[unit];
    return (v > 0 && v < 0.05 ? "<0.1" : v.toFixed(1)) + " " + unit;
  };
  useEffect(() => {
    function restore() {
      openPreview(null);
      const params = linkParams(location.search);
      const scan = !params.size && location.hash.startsWith("#qr=");
      const entry = scan ? readQR("desk", location.hash) : null;
      receive(entry);
      const state =
        scan && !entry
          ? null
          : readDesk(entry ? new URLSearchParams(entry.query) : params);
      clearDrafts((n) => n + 1);
      set(state ?? defaultDesk);
      select(state && is3D(state.view) ? "seat" : "desk");
      say(state ? "" : "Invalid link. Showing the default desk.");
      link("");
    }
    if (location.hash.startsWith("#qr=")) restore();
    window.addEventListener("popstate", restore);
    return () => {
      window.removeEventListener("popstate", restore);
    };
  }, []);
  function update(patch: Partial<Desk>, replace = false) {
    const next = { ...desk, ...patch };
    set(next);
    say("");
    link("");
    const query = deskQuery(next);
    const url =
      query === deskQuery(defaultDesk) ? location.pathname : "?" + query;
    receive(null);
    writeHistory(
      url,
      replace,
      query !== deskQuery(desk) || !!notice || !!incoming,
    );
  }
  function change(side: Side, patch: Partial<Monitor>, replace = false) {
    update({ [side]: { ...desk[side], ...patch } }, replace);
  }
  async function share() {
    const url = location.origin + location.pathname + "?" + deskQuery(desk);
    say("");
    link("");
    try {
      if (navigator.share) {
        await navigator.share({
          title: "My dual monitor setup | CompareBySize",
          url,
        });
        return;
      }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      say("Setup link copied!");
    } catch {
      link(url);
    }
  }
  function field(
    name: string,
    prop: Property,
    value: number,
    save: (v: number) => void,
  ) {
    return (
      <Field
        key={[revision, tab, prop, value, unit].join("-")}
        name={name}
        prop={prop}
        value={value}
        unit={unit}
        onChange={save}
      />
    );
  }
  function editor(side: Side) {
    const m = desk[side];
    const other = side === "left" ? "right" : "left";
    return (
      <>
        <div className="deskFields">
          {field("Diagonal", "diagonal", m.diagonal, (diagonal) =>
            change(side, { diagonal }),
          )}
          <label className="deskField">
            Aspect ratio
            <select
              value={m.ratio}
              onChange={(e) =>
                change(side, {
                  native: 0,
                  ratio: e.target.value as Monitor["ratio"],
                })
              }
            >
              {ratios.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="group">
          {["Landscape", "Portrait"].map((mode, i) => (
            <button
              key={mode}
              aria-pressed={m.portrait === !!i}
              onClick={() => change(side, { portrait: !!i })}
            >
              {mode}
            </button>
          ))}
        </div>
        <div className="deskFields">
          {field("Bezel per edge", "bezel", m.bezel, (bezel) =>
            change(side, { bezel }),
          )}
          {field("Body thickness", "thickness", m.thickness, (thickness) =>
            change(side, { thickness }),
          )}
          {field("Stand width", "standWidth", m.standWidth, (standWidth) =>
            change(side, { standWidth }),
          )}
          {field("Stand depth", "standDepth", m.standDepth, (standDepth) =>
            change(side, { standDepth }),
          )}
        </div>
        <button
          className="copyDesk"
          onClick={() => update({ [other]: { ...m } })}
        >
          Copy settings to {other} monitor
        </button>
      </>
    );
  }
  const { side, front, collision, fits } = result;
  return (
    <div className="deskApp">
      <header>
        <div className="wrap flex justify-between items-center">
          <Link href="/" prefetch={false}>
            <strong>
              <i />
              CompareBy<span>Size</span>
            </strong>
          </Link>
          <button
            disabled={!ready}
            className="primary"
            aria-label="Share setup"
            onClick={share}
          >
            <Share2 />
            Share<span> setup</span>
          </button>
        </div>
      </header>
      <main className="wrap" aria-busy={!ready}>
        <div className="deskHeading">
          <div className="flex items-center justify-between">
            <Link href="/" prefetch={false}>
              <ArrowLeft /> TV<span className="deskBackText">comparison</span>
            </Link>
            <div className="deskMedia">
              <button disabled={!ready} onClick={() => openPreview("photo")}>
                <ImagePlus />
                Desk photo
              </button>
              <button disabled={!ready} onClick={() => openPreview("ar")}>
                <Camera />
                Desk AR
              </button>
            </div>
          </div>
          {preview && (
            <DeskPreview
              photo={preview === "photo"}
              initial={desk}
              close={() => openPreview(null)}
              apply={(next) => {
                clearDrafts((n) => n + 1);
                update(next);
                openPreview(null);
              }}
            />
          )}
          <div className="flex justify-between items-center">
            <h1>Dual monitor desk calculator</h1>
            <button
              disabled={!ready}
              aria-label="Reset setup"
              onClick={() => {
                select("desk");
                clearDrafts((n) => n + 1);
                update(defaultDesk);
              }}
            >
              <RotateCcw />
              <span>Reset</span>
            </button>
          </div>
        </div>
        <noscript>Enable JavaScript to adjust this setup.</noscript>
        {incoming && (
          <QRReceipt
            kind="desk"
            entry={incoming}
            key={incoming.name + incoming.query}
            dismiss={() => {
              history.replaceState(null, "", "?" + incoming.query);
              receive(null);
            }}
          />
        )}
        {notice && <p role="status">{notice}</p>}
        {manual && (
          <label>
            Copy setup link
            <input readOnly value={manual} onFocus={(e) => e.target.select()} />
          </label>
        )}
        <fieldset
          disabled={!ready}
          className="deskGrid min-w-0"
          data-three={three}
        >
          <section className="deskPreview" aria-label="Desk preview">
            <div className="deskToolbar">
              <div className="group">
                <button
                  aria-pressed={desk.view === "front"}
                  onClick={() => {
                    if (tab === "seat") select("desk");
                    update({ view: "front" });
                  }}
                >
                  <Display />
                  Front
                </button>
                <button
                  aria-pressed={desk.view === "top"}
                  onClick={() => {
                    if (tab === "seat") select("desk");
                    update({ view: "top" });
                  }}
                >
                  <PanelsTopLeft />
                  Top
                </button>
                <button
                  aria-pressed={three}
                  aria-label="3D desk"
                  onClick={() => {
                    select("seat");
                    update({ view: "seated" });
                  }}
                >
                  <Box /> 3D
                </button>
              </div>
              <div className="group">
                {(Object.keys(units) as Unit[]).map((u) => (
                  <button
                    key={u}
                    aria-pressed={unit === u}
                    onClick={() => update({ unit: u })}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            {three ? (
              <SeatView
                calibration={desk.view === "seated" ? matched : null}
                paused={desk.view === "seated" && !!device && !matched}
                desk={desk}
                result={result}
                update={update}
                measure={measure}
              />
            ) : (
              <Drawing desk={desk} result={result} measure={measure} />
            )}
            <div className="deskVerdict" aria-live="polite" data-fit={fits}>
              <h2>
                {fits ? <CheckCircle2 /> : <CircleAlert />}
                {collision
                  ? "Stands overlap"
                  : !fits
                    ? "Beyond desk edges"
                    : "Fits on the desk"}
              </h2>
              <div className="deskMetrics">
                <div>
                  {side < 0 ? "Over each side" : "Each side"}
                  <strong>{measure(side)}</strong>
                </div>
                <div>
                  {front < 0 ? "Over front" : "Free in front"}
                  <strong>{measure(front)}</strong>
                </div>
                <div>
                  Depth used<strong>{measure(result.depth)}</strong>
                </div>
              </div>
              {collision && (
                <p>
                  Increase the gap or reduce the stand size. Check the top view.
                </p>
              )}
            </div>
          </section>
          <section className="deskControls" aria-label="Setup">
            <div className="group">
              {(["desk", ...sides, "seat"] as const)
                .filter((t) => t !== "seat" || three)
                .map((t) => (
                  <button
                    key={t}
                    aria-pressed={tab === t}
                    onClick={() => select(t)}
                  >
                    {names[t]}
                    {(t === "left" || t === "right") && !three
                      ? " " + desk[t].diagonal + "″"
                      : ""}
                  </button>
                ))}
            </div>
            {tab === "seat" ? (
              <>
                {desk.view === "seated" && (
                  <CalibrationPanel
                    target="desk"
                    value={device}
                    set={calibrate}
                    display={display}
                    imperial={unit === "in"}
                  />
                )}
                <SeatSettings desk={desk} update={update} measure={measure} />
              </>
            ) : tab === "desk" ? (
              <>
                <div className="deskFields">
                  {field("Desk width", "width", desk.width, (width) =>
                    update({ width }),
                  )}
                  {field("Desk depth", "depth", desk.depth, (depth) =>
                    update({ depth }),
                  )}
                </div>
                <div className="deskPair">
                  <h2>Monitor pair</h2>
                  <button
                    aria-label="Swap monitors"
                    onClick={() => update({ left: right, right: left })}
                  >
                    <ArrowLeftRight />
                    Swap
                  </button>
                </div>
                <a
                  className="inline-flex items-center min-h-11 text-blue-700 underline"
                  href="#density"
                >
                  Compare PPI &amp; OS scaling ↓
                </a>
                <PairButtons desk={desk} update={update} />
                <p>
                  Select Left or Right to edit one screen, rotate it or adjust
                  its stand.
                </p>
                {field("Gap between inner edges", "gap", desk.gap, (gap) =>
                  update({ gap }),
                )}
              </>
            ) : (
              editor(tab)
            )}
            <div className="deskAngles">
              <h2>Inward angle</h2>
              {sides.map((t) => (
                <label key={t}>
                  {names[t]}
                  <input
                    type="range"
                    aria-label={names[t] + " inward angle"}
                    min="0"
                    max="60"
                    value={desk[t].angle}
                    onChange={(e) =>
                      change(t, { angle: +e.target.value }, true)
                    }
                  />
                  <span>{desk[t].angle}°</span>
                </label>
              ))}
            </div>
            <DeviceSave
              state={desk}
              storageKey="cbs-desk"
              serialize={deskQuery}
              deserialize={readSavedDesk}
              title={deskTitle}
              restore={(next) => {
                clearDrafts((n) => n + 1);
                select(is3D(next.view) ? "seat" : "desk");
                update(next);
              }}
            />
          </section>
        </fieldset>
        <Density desk={desk} change={change} ready={ready} />
        <article className="deskNotes">
          <h2>How much space do two monitors need?</h2>
          <p>
            Allow {measure(result.width)} of width and {measure(result.depth)}{" "}
            of depth for this setup. Angling a screen can save width but brings
            its outer edge closer to you. Use Top to see the space left for your
            keyboard.
          </p>
          {three && (
            <p>
              Drag sideways or use the arrows to turn. The angles below the
              scene show each active screen’s horizontal span from your seat,
              even in Overview. The keyboard and mouse are size references shown
              when space allows.
            </p>
          )}
          <div className="deskSizes">
            {result.monitors.map((m, i) => (
              <div key={i}>
                {i ? "Right" : "Left"} · {m.diagonal}″ · {m.ratio}
                <strong>
                  {measure(m.w)} × {measure(m.h)}
                </strong>
                Frame width × height before angling
              </div>
            ))}
          </div>
          <p>
            We center the full footprint and place its back edge flush with the
            desk. Each flat screen turns inward from its inner front edge.
            Stands are centered rectangles that turn with the screen. Screen
            centers line up at an illustrative height.
          </p>
          <p>
            Check your model’s actual frame, stand and rotation limits. Leave
            extra space for cables, mounting hardware and ventilation. Shared
            links include your dimensions and settings.
          </p>
          <a
            className="inline-flex min-h-11 items-center text-blue-700 underline"
            href={bedPath}
          >
            Compare bed and mattress sizes
          </a>
        </article>
      </main>
    </div>
  );
}
