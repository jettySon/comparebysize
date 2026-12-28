import { useState } from "react";
import { magnitude } from "./tv-format";
import { House, Info } from "lucide-react";
import {
  screen,
  placement,
  units,
  readLength,
  type State,
  type Room,
  type Unit,
} from "./model";

const fields = {
  distance: "Viewing distance",
  wall: "Wall width",
  height: "Screen center height",
};
type Field = keyof Room;
type Props = {
  state: State;
  change: (p: Partial<State>) => void;
  colors: string[];
};

export default function RoomPanel({ state, change, colors }: Props) {
  const { unit, sizes, base, studio } = state;
  const stand = studio?.mount === "stand";
  const [draft, set] = useState<{ field: Field; text: string } | null>(null);
  const factor = (field: Field) =>
    field === "distance" && unit === "cm" ? 1000 : units[unit];
  const edited =
    draft && readLength(draft.text.replace(",", "."), factor(draft.field));
  const room = draft && edited ? { ...state, [draft.field]: edited } : state;
  const tvs = sizes.map((d, i) => {
    const tv = screen(d);
    return {
      ...tv,
      ...placement(tv, room, studio?.mount),
      color: colors[i],
      baseline: i === base,
    };
  });
  const span = Math.max(room.wall, ...tvs.map((t) => t.w));
  const low = Math.min(0, ...tvs.map((t) => t.bottom));
  const high = Math.max(...tvs.map((t) => t.bottom + t.h));
  const scale = Math.min(440 / span, 202 / (high - low));
  const floor = 228 + low * scale;
  function length(mm: number) {
    return magnitude(mm / units[unit]) + " " + unit;
  }
  return (
    <section
      id="wall-planner"
      tabIndex={-1}
      className="room"
      aria-label="Room planner"
    >
      <div className="roomHead">
        <h2>
          <House />
          TVs in your room
        </h2>
        <select
          aria-label="Measurement units"
          value={unit}
          onChange={(e) => change({ unit: e.target.value as Unit })}
        >
          {Object.keys(units).map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </div>
      <div className="planner">
        <div>
          {(Object.keys(fields) as Field[]).map((field) => {
            if (field === "height" && stand)
              return (
                <div key={field} className="standHeight">
                  Screen bottom on stand · {length(tvs[0].bottom)}
                  <button
                    onClick={() =>
                      change({ studio: { ...studio, mount: "wall" } })
                    }
                  >
                    Switch to wall mount
                  </button>
                </div>
              );
            const active = draft?.field === field;
            const invalid = active && edited === null;
            const value = String(
              Number((state[field] / factor(field)).toFixed(5)),
            );
            return (
              <div key={field} className="roomField">
                <label htmlFor={field}>{fields[field]}</label>
                <div>
                  <input
                    id={field}
                    inputMode="decimal"
                    aria-invalid={invalid}
                    aria-describedby={field + "-hint"}
                    value={active ? draft.text : value}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => set({ field, text: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") set(null);
                    }}
                    onBlur={() => {
                      if (
                        active &&
                        edited &&
                        draft.text !== value &&
                        edited !== state[field]
                      )
                        change({ [field]: edited });
                      set(null);
                    }}
                  />
                  {factor(field) === 1000 ? "m" : unit}
                </div>
                <small id={field + "-hint"}>
                  {invalid
                    ? "Use a length from 1 mm to 100 m. Last valid value shown."
                    : {
                        distance: "From your eyes to the screen",
                        wall: "Available space across the wall",
                        height: "From the floor to the screen center",
                      }[field]}
                </small>
              </div>
            );
          })}
        </div>
        <figure>
          <svg
            className="wallDiagram"
            viewBox="0 0 500 260"
            role="img"
            aria-label="Front view of screens centered on the wall"
          >
            <rect
              x={250 - (room.wall * scale) / 2}
              width={room.wall * scale}
              y="8"
              height={floor - 8}
              fill="#e6edf7"
              stroke="#a0afc4"
            />
            <path d={`M10 ${floor}H490`} stroke="#64748b" strokeWidth="2" />
            {[...tvs]
              .sort((a, b) => b.d - a.d)
              .map((t) => (
                <rect
                  key={t.d}
                  x={250 - (t.w * scale) / 2}
                  y={floor - (t.bottom + t.h) * scale}
                  width={t.w * scale}
                  height={t.h * scale}
                  fill={t.color}
                  fillOpacity=".12"
                  stroke={t.color}
                  strokeWidth="2.5"
                  strokeDasharray={t.baseline ? "8 5" : undefined}
                />
              ))}
            {!stand && (
              <circle
                cx="250"
                cy={floor - room.height * scale}
                r="4"
                fill="#15223c"
              />
            )}
            <text x="250" y="252" textAnchor="middle" fontSize="17">
              Floor
            </text>
          </svg>
          <figcaption>
            {stand ? "Aligned on the stand" : "Centered on the wall"} · Scaled
            illustration
          </figcaption>
        </figure>
      </div>
      <div aria-live="polite">
        {tvs.map((t) => (
          <div className="placement" key={t.d}>
            <strong style={{ color: t.color }}>{t.d}″</strong>
            <div>
              <bdi>{t.angle.toFixed(1)}°</bdi>Horizontal viewing angle
            </div>
            <div className={t.gap < 0 ? "warning" : ""}>
              <bdi>
                {t.gap === 0
                  ? "Exact screen width"
                  : length(t.gap) +
                    (t.gap < 0 ? " too wide" : " free in total")}
              </bdi>
              {t.gap === 0
                ? "No side clearance"
                : length(t.side) +
                  (t.gap < 0 ? " over each side" : " free on each side")}
            </div>
            <div className={t.bottom < 0 ? "warning" : ""}>
              <bdi>{length(t.bottom)}</bdi>Screen bottom{" "}
              {t.bottom < 0 ? "below" : "above"} floor
            </div>
          </div>
        ))}
      </div>
      <p>
        <Info />
        Angles assume a centered, straight-on view. Check the manufacturer’s
        outer dimensions, stand and required clearance before mounting.
      </p>
    </section>
  );
}
