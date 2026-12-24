import { useState } from "react";
import { Armchair, House, PanelsTopLeft, Tv, Scan } from "lucide-react";
import {
  forms,
  clamp,
  exact,
  preset,
  resize,
  seatLimit,
  type Form,
  type Living,
} from "../living-model";
import { horizontal, placeDoor, wallLength, walls } from "../furniture-model";
import { units, valid, type Unit } from "../model";
import { finishes } from "../studio-model";
import type { Tools } from "./stage";
import { measure } from "../bed-size-comparison/drawing";

const tabs = {
  sofa: ["Sofa", Armchair],
  table: ["Furniture", PanelsTopLeft],
  tv: ["TV", Tv],
  room: ["Room", House],
} as const;
export type Tab = keyof typeof tabs | "rug";
export const formNames: Record<Form, string> = {
  straight: "Straight",
  left: "L left",
  right: "L right",
  u: "U shape",
  recliner: "Recliner",
};
function PlanIcon({ shape }: { shape: Form }) {
  return (
    <svg
      className="diagram sofaIcon"
      viewBox="0 0 60 35"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      {(shape === "left" || shape === "u") && (
        <rect
          x="3"
          y="2"
          width="15"
          height="22"
          rx="3"
          fill="currentColor"
          fillOpacity=".2"
        />
      )}
      {(shape === "right" || shape === "u") && (
        <rect
          x="42"
          y="2"
          width="15"
          height="22"
          rx="3"
          fill="currentColor"
          fillOpacity=".2"
        />
      )}
      {shape === "recliner" && (
        <path d="M10 14 V3 H50 V14 M30 3V14" strokeDasharray="3 2" />
      )}
      <rect
        x="3"
        y="14"
        width="54"
        height="18"
        rx="4"
        fill="currentColor"
        fillOpacity=".12"
      />
      <path d="M9 14 V26 H51 V14 M23 14 V26 M37 14 V26" />
    </svg>
  );
}
function Field({
  label,
  n,
  unit,
  min,
  max,
  save,
  precision = 4,
}: {
  label: string;
  n: number;
  unit: Unit;
  min: number;
  max: number;
  save: (v: number) => void;
  precision?: number;
}) {
  const [error, warn] = useState("");
  const factor = units[unit],
    display = String(Number((n / factor).toFixed(3)));
  return (
    <label className="livingField">
      {label} ({unit})
      <input
        key={display + unit}
        aria-label={label + " in " + unit}
        defaultValue={display}
        inputMode={min < 0 ? "text" : "decimal"}
        aria-invalid={!!error}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.value = display;
          if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const text = e.currentTarget.value.trim().replace(",", ".");
          if (text === display) {
            warn("");
            return;
          }
          const value = Number((Number(text) * factor).toFixed(precision));
          if (
            !/^-?\d{1,5}(\.\d{1,3})?$/.test(text) ||
            value < min - 1e-7 ||
            value > max + 1e-7
          ) {
            warn(
              "Use " +
                Math.ceil((min / factor) * 1000) / 1000 +
                " to " +
                Math.floor(((max + 1e-7) / factor) * 1000) / 1000 +
                " " +
                unit +
                ".",
            );
            e.currentTarget.value = display;
            return;
          }
          warn("");
          save(value);
        }}
      />
      {error && <span role="alert">{error}</span>}
    </label>
  );
}
function Television({ s, change }: Tools) {
  const [error, warn] = useState(false);
  return (
    <>
      <label className="livingField">
        Selected TV diagonal (in)
        <input
          defaultValue={s.tv}
          key={s.tv}
          inputMode="decimal"
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.value = String(s.tv);
            if (e.key === "Escape" || e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={(e) => {
            const value = e.currentTarget.value.trim().replace(",", ".");
            if (
              !valid(value) ||
              (+value !== s.tv && s.sizes.includes(+value))
            ) {
              warn(true);
              e.currentTarget.value = String(s.tv);
              return;
            }
            warn(false);
            if (+value !== s.tv)
              change({
                tv: +value,
                sizes: s.sizes.map((v) => (v === s.tv ? +value : v)),
              });
          }}
        />
        {error && (
          <span role="alert">Use a unique diagonal from 1 to 300 inches.</span>
        )}
      </label>
      <div className="livingChoices">
        {[55, 65, 75, 85].map((tv) => (
          <button
            key={tv}
            aria-pressed={s.tv === tv}
            onClick={() =>
              change({
                tv,
                sizes: s.sizes.includes(tv)
                  ? s.sizes
                  : s.sizes.map((n) => (n === s.tv ? tv : n)),
              })
            }
          >
            {tv}″
          </button>
        ))}
      </div>
      <p>Edit the selected size or switch TVs below the scene.</p>
    </>
  );
}
export function Editor(
  props: Tools & { tab: Tab; setTab: (t: Tab) => void; ar: () => void },
) {
  const { s, change, tab, setTab } = props;
  const unit = s.unit,
    door = s.door;
  const key = tab === "rug" ? "table" : tab;
  function field(
    label: string,
    n: number,
    min: number,
    max: number,
    save: (v: number) => void,
    precision?: number,
  ) {
    return (
      <Field
        key={label + unit}
        {...{ label, n, min, max, unit, save, precision }}
      />
    );
  }
  function toggle(label: string, active: boolean, edit: (v: boolean) => void) {
    return (
      <label className="livingToggle">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => edit(e.target.checked)}
        />
        {label}
      </label>
    );
  }
  function piece(k: "table" | "rug") {
    const p = s[k],
      name = k === "table" ? "Table" : "Rug";
    const on = k === "table" ? s.showTable : s.showRug;
    const edit = (patch: Partial<typeof p>) =>
      change({ [k]: { ...p, ...patch } });
    return (
      <div className="livingObject" key={k}>
        {toggle(k === "table" ? "Coffee table" : "Area rug", on, (v) =>
          change(k === "table" ? { showTable: v } : { showRug: v }),
        )}
        {on && (
          <div className="livingFields">
            {field(name + " width", p.w, 200, 8000, (w) => edit({ w }))}
            {field(name + " depth", p.d, 200, 10000, (d) => edit({ d }))}
            {field(name + " from left", p.x, 0, s.width, (x) => edit({ x }))}
            {field(name + " from TV", p.y, 0, s.depth, (y) => edit({ y }))}
          </div>
        )}
      </div>
    );
  }
  const limit = seatLimit(s.sw);
  return (
    <section className="livingEditor" aria-label="Plan settings">
      <div className="livingTabs">
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map((k) => {
          const [label, Icon] = tabs[k];
          return (
            <button key={k} aria-pressed={key === k} onClick={() => setTab(k)}>
              <Icon />
              {label}
            </button>
          );
        })}
      </div>
      <div className="livingEdit" key={key}>
        {key === "sofa" && (
          <>
            <h2>Sofa style</h2>
            <div className="livingShapes">
              {forms.map((shape) => (
                <button
                  key={shape}
                  aria-pressed={s.form === shape}
                  onClick={() => change({ form: shape })}
                >
                  <PlanIcon shape={shape} />
                  {formNames[shape]}
                </button>
              ))}
            </div>
            <div className="livingChoices">
              {([2, 3, 4] as const).map((n) => (
                <button
                  key={n}
                  aria-pressed={s.seats === n}
                  onClick={() => change(preset(s, n))}
                >
                  {n} seats
                </button>
              ))}
            </div>
            {s.form === "recliner" &&
              toggle("Extend footrests", s.open, (open) => change({ open }))}
            <div className="livingFields">
              {field(
                "Sofa width",
                s.sw,
                1200,
                5500,
                (sw) =>
                  change({
                    sw,
                    chaise: Math.min(s.chaise, sw / 2),
                    seat: clamp(s.seat, -seatLimit(sw), seatLimit(sw)),
                  }),
                2,
              )}
              {field("Body depth", s.sd, 600, 1600, (sd) => change({ sd }))}
              {s.form !== "straight" &&
                field(
                  s.form === "recliner" ? "Footrest reach" : "Extra depth",
                  s.reach,
                  100,
                  2200,
                  (reach) => change({ reach }),
                )}
              {(s.form === "left" || s.form === "right" || s.form === "u") &&
                field("Chaise width", s.chaise, 250, s.sw / 2, (chaise) =>
                  change({ chaise }),
                )}
            </div>
            <p>
              {s.form === "left" || s.form === "right" || s.form === "u"
                ? "Left and right are as seated. Extra depth extends beyond the seat. "
                : ""}
              Seat counts load example sizes. Enter your product dimensions
              above.
            </p>
            <h3>Position</h3>
            <div className="livingFields">
              {field("TV distance", s.distance, 1000, 9200, (distance) =>
                change({ distance }),
              )}
              {field("From center", s.offset, -4000, 4000, (offset) =>
                change({ offset }),
              )}
            </div>
            <p>
              Use a negative offset to move left. Distance runs from your eyes
              straight to the TV wall.
            </p>
            <h3>Room finish</h3>
            <div className="livingChoices">
              {finishes.map((finish, i) => (
                <button
                  key={finish}
                  aria-pressed={s.finish === finish}
                  onClick={() => change({ finish })}
                >
                  <span
                    className="finishDot"
                    style={{ background: ["#568886", "#d9bd97", "#465773"][i] }}
                  />
                  {finish}
                </button>
              ))}
            </div>
            <button className="livingAR" onClick={props.ar}>
              <Scan />
              Preview sofa in AR
            </button>
          </>
        )}
        {key === "table" && (
          <>
            {piece("table")}
            {piece("rug")}
            <p>
              Measure from the left and TV walls to the nearest edge. Rugs can
              sit under furniture.
            </p>
            <h3>Media console</h3>
            <div className="livingFields">
              {field("Console width", s.cabinet, 500, 7000, (cabinet) =>
                change({ cabinet }),
              )}
              {field(
                "Console depth",
                s.cabinetDepth,
                200,
                1200,
                (cabinetDepth) => change({ cabinetDepth }),
              )}
            </div>
            <p>The console stays centered under the TV.</p>
          </>
        )}
        {key === "tv" && (
          <>
            <h2>TV &amp; viewing position</h2>
            <Television {...props} />
            <div className="livingChoices">
              {(["wall", "stand"] as const).map((mount) => (
                <button
                  key={mount}
                  aria-pressed={s.mount === mount}
                  onClick={() => change({ mount })}
                >
                  {mount === "wall" ? "Wall mount" : "TV stand"}
                </button>
              ))}
            </div>
            <div className="livingFields">
              {s.mount === "wall" &&
                field("TV center", s.height, 1, 4000, (height) =>
                  change({ height }),
                )}
              {field(
                "Eye height",
                s.eye,
                650,
                1550,
                (eye) => change({ eye }),
                2,
              )}
              {field("TV distance", s.distance, 1000, 9200, (distance) =>
                change({ distance }),
              )}
              {field(
                "Seat offset",
                s.seat,
                -limit,
                limit,
                (seat) => change({ seat }),
                2,
              )}
            </div>
            <p>
              Seat offset is relative to the sofa center. Use a negative number
              for left.
            </p>
            {toggle(
              "Outline " + s.sizes[s.base] + "″ when comparing",
              s.outline,
              (outline) => change({ outline }),
            )}
            <p>
              {measure(props.r.tv.w, unit)} × {measure(props.r.tv.h, unit)}{" "}
              screen. The frame and mount depend on the product.
            </p>
          </>
        )}
        {key === "room" && (
          <>
            <h2>Room dimensions</h2>
            <div className="livingFields">
              {field(
                "Room width",
                s.width,
                2800,
                8000,
                (w) => change(resize(s, w, s.depth)),
                2,
              )}
              {field(
                "Room depth",
                s.depth,
                2500,
                10000,
                (d) => change(resize(s, s.width, d)),
                2,
              )}
              {field(
                "Ceiling",
                s.ceiling,
                2200,
                4000,
                (ceiling) => change({ ceiling }),
                2,
              )}
              {s.entry &&
                field("Path width", s.path, 150, 1200, (path) =>
                  change({ path }),
                )}
            </div>
            {toggle("Entry door", s.entry, (entry) => change({ entry }))}
            {s.entry && (
              <>
                <div className="livingFields">
                  <label className="livingField">
                    Door wall
                    <select
                      value={door.wall}
                      onChange={(e) =>
                        change({
                          door: placeDoor(
                            { ...door, wall: walls[e.target.selectedIndex] },
                            s,
                          ),
                        })
                      }
                    >
                      {walls.map((v, i) => (
                        <option value={v} key={v}>
                          {["TV wall", "Right", "Back", "Left"][i]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="livingField">
                    Hinge
                    <select
                      value={+door.end}
                      onChange={(e) =>
                        change({ door: { ...door, end: !!+e.target.value } })
                      }
                    >
                      <option value="0">
                        {horizontal(door) ? "Left" : "Top"}
                      </option>
                      <option value="1">
                        {horizontal(door) ? "Right" : "Bottom"}
                      </option>
                    </select>
                  </label>
                  {field("Door width", door.size, 400, 1200, (size) =>
                    change({ door: placeDoor({ ...door, size }, s) }),
                  )}
                  {field(
                    horizontal(door) ? "Door from left" : "Door from TV",
                    door.offset,
                    0,
                    wallLength(door, s) - door.size,
                    (offset) => change({ door: { ...door, offset } }),
                  )}
                </div>
                {toggle("Opens outward", door.out, (out) =>
                  change({ door: { ...door, out } }),
                )}
              </>
            )}
            <div className="livingFields">
              <label className="livingField">
                Window wall
                <select
                  value={s.windowSide}
                  onChange={(e) =>
                    change({
                      windowSide: e.target.value as Living["windowSide"],
                    })
                  }
                >
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                  <option value="none">None</option>
                </select>
              </label>
              {s.windowSide !== "none" && (
                <>
                  {field(
                    "Window width",
                    s.windowWidth,
                    300,
                    2500,
                    (windowWidth) =>
                      change({
                        windowWidth,
                        windowOffset: Math.min(
                          s.windowOffset,
                          exact(s.depth - windowWidth),
                        ),
                      }),
                  )}
                  {field(
                    "Window from TV",
                    s.windowOffset,
                    0,
                    s.depth - s.windowWidth,
                    (windowOffset) => change({ windowOffset }),
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
