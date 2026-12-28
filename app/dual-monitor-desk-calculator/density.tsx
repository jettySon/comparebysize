import { Field } from "./field";
import { ratios } from "../desk-model";
import type { Desk, Monitor } from "../desk-model";
import { density, matchingScale, resolutions, scales } from "../density";

type Side = "left" | "right";
export default function Density({
  desk,
  change,
  ready,
  standalone = false,
}: {
  desk: Desk;
  change: (side: Side, patch: Partial<Monitor>) => void;
  ready: boolean;
  standalone?: boolean;
}) {
  const left = density(desk.left),
    right = density(desk.right);
  const match = matchingScale(desk.left, desk.right);
  const max = Math.max(
    left.logicalWidth,
    right.logicalWidth,
    (left.logicalHeight * 100) / 64,
    (right.logicalHeight * 100) / 64,
  );
  const area = (m: typeof left) => m.logicalWidth * m.logicalHeight;
  const delta = 100 * (area(right) / area(left) - 1);
  return (
    <fieldset id="density" disabled={!ready} className="density">
      <legend>Resolution, PPI &amp; OS scaling</legend>
      <p>
        Choose each panel’s native resolution.{" "}
        {!standalone &&
          "Change the diagonal or aspect ratio in Left or Right above. "}{" "}
        Changing the ratio resets the resolution.
      </p>
      <div className="densityPair">
        {(["left", "right"] as const).map((side) => {
          const m = desk[side],
            name = side === "left" ? "Left" : "Right",
            result = side === "left" ? left : right;
          return (
            <div key={side}>
              <h3>
                {name} · {m.diagonal}″ · {m.ratio}{" "}
                {m.portrait ? "· Portrait" : ""}
              </h3>
              {standalone && (
                <>
                  <Field
                    name={name + " diagonal"}
                    prop="diagonal"
                    unit="in"
                    value={m.diagonal}
                    onChange={(diagonal) => change(side, { diagonal })}
                  />
                  <label className="deskField">
                    Aspect ratio
                    <select
                      aria-label={name + " aspect ratio"}
                      value={m.ratio}
                      onChange={(e) =>
                        change(side, {
                          ratio: e.target.value as Monitor["ratio"],
                          native: 0,
                        })
                      }
                    >
                      {ratios.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              <label className="deskField">
                Native resolution
                <select
                  aria-label={name + " native resolution"}
                  value={m.portrait ? result.height : result.width}
                  onChange={(e) => change(side, { native: +e.target.value })}
                >
                  {resolutions[m.ratio].map(([x, y]) => (
                    <option key={x} value={x}>
                      {x} × {y}
                    </option>
                  ))}
                </select>
              </label>
              <label className="deskField">
                OS scaling
                <select
                  aria-label={name + " OS scaling"}
                  value={m.scale}
                  onChange={(e) => change(side, { scale: +e.target.value })}
                >
                  {scales.map((n) => (
                    <option value={n} key={n}>
                      {n}%
                    </option>
                  ))}
                </select>
              </label>
            </div>
          );
        })}
      </div>
      <table aria-label="Display comparison">
        <thead>
          <tr>
            <th>Metric</th>
            <th>Left</th>
            <th>Right</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Density (PPI)", ...[left, right].map((r) => r.ppi.toFixed(1))],
            [
              "Pixel pitch",
              ...[left, right].map((r) => r.pitch.toFixed(3) + " mm"),
            ],
            [
              "16 px icon",
              ...[left, right].map((r) => r.sample.toFixed(2) + " mm"),
            ],
          ].map(([label, a, b]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{a}</td>
              <td>{b}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">
              Workspace
              <br />
              (logical px)
            </th>
            {[left, right].map((r, i) => (
              <td key={i}>
                {Math.round(r.logicalWidth)} × {Math.round(r.logicalHeight)}
                <svg viewBox="0 0 100 66" aria-hidden="true">
                  <rect
                    x={(100 - (100 * r.logicalWidth) / max) / 2}
                    y={65 - (100 * r.logicalHeight) / max}
                    width={(100 * r.logicalWidth) / max}
                    height={(100 * r.logicalHeight) / max}
                    fill={i ? "#087d79" : "#255dcc"}
                  />
                </svg>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p aria-live="polite">
        <strong>
          {delta === 0
            ? "Both desktops have the same logical area."
            : `The right desktop has ${Math.abs(delta) < 0.1 ? "<0.1" : Math.abs(delta).toFixed(1)}% ${delta > 0 ? "more" : "less"} logical area.`}
        </strong>{" "}
        For the closest physical icon size, set the right display to {match}%.
      </p>
      {match !== desk.right.scale && (
        <button onClick={() => change("right", { scale: match })}>
          Set right to {match}%
        </button>
      )}
      <p>
        Higher PPI means finer pixels. Scaling enlarges interface elements
        without changing PPI. Estimates assume square pixels, native output and
        100% app zoom. Workspace is resolution divided by scale, before
        taskbars. OS rounding and macOS scaled modes can differ.
      </p>
    </fieldset>
  );
}
