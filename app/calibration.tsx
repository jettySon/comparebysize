import { useRef, useState, useSyncExternalStore } from "react";
import { Ruler, X, Check, ScanEye } from "lucide-react";
import { units, type Unit } from "./model";
import {
  calibrate,
  readMeasure,
  linePixels,
  sameDisplay,
  type Calibration,
  type Display,
} from "./calibration-model";

function signature() {
  return [
    Math.hypot(window.screen.width, window.screen.height),
    window.devicePixelRatio,
    window.visualViewport?.scale ?? 1,
  ].join(":");
}
function subscribe(notify: () => void) {
  window.addEventListener("resize", notify);
  window.addEventListener("focus", notify);
  window.visualViewport?.addEventListener("resize", notify);
  return () => {
    window.removeEventListener("resize", notify);
    window.removeEventListener("focus", notify);
    window.visualViewport?.removeEventListener("resize", notify);
  };
}
export function useDisplay() {
  const key = useSyncExternalStore(subscribe, signature, () => "0:1:1");
  const [diagonalPx, ratio, scale] = key.split(":").map(Number);
  return { diagonalPx, ratio, scale };
}

type Props = {
  value: Calibration | null;
  display: Display;
  set: (c: Calibration | null) => void;
  imperial: boolean;
  target?: "desk" | "sofa";
};
type Field = { raw: string; unit: Unit };
function field(mm: number | undefined, unit: Unit) {
  return {
    raw: mm === undefined ? "" : String(Number((mm / units[unit]).toFixed(6))),
    unit,
  };
}
function Measurement({
  name,
  value,
  onChange,
}: {
  name: string;
  value: Field;
  onChange: (f: Field) => void;
}) {
  return (
    <div className="measureField">
      <input
        aria-label={name}
        autoComplete="off"
        inputMode="decimal"
        placeholder="Enter length"
        value={value.raw}
        onChange={(e) => onChange({ ...value, raw: e.target.value })}
      />
      <select
        aria-label={name + " unit"}
        value={value.unit}
        onChange={(e) => {
          const mm = readMeasure(value.raw, value.unit);
          onChange(
            field(Number.isFinite(mm) ? mm : undefined, e.target.value as Unit),
          );
        }}
      >
        {Object.keys(units).map((u) => (
          <option key={u}>{u}</option>
        ))}
      </select>
    </div>
  );
}
function Setup({
  value,
  display,
  set,
  imperial,
  target,
  close,
}: Props & { close: () => void }) {
  const [method, mode] = useState<Calibration["method"]>(
    value?.method ?? "line",
  );
  const [line, measure] = useState(
    field(
      value?.method === "line" && sameDisplay(value.display, display)
        ? value.lengthMM
        : undefined,
      imperial ? "in" : "mm",
    ),
  );
  const [diag, size] = useState(
    field(value?.method === "diagonal" ? value.lengthMM : undefined, "in"),
  );
  const [eyes, distance] = useState(
    field(value?.eyeMM, imperial ? "in" : "cm"),
  );
  const fromLine = method === "line";
  const length = fromLine ? line : diag;
  const mm = readMeasure(length.raw, length.unit);
  const eye = readMeasure(eyes.raw, eyes.unit);
  const result = calibrate(method, mm, eye, display);
  const wrongSize =
    length.raw && !calibrate(method, mm, 500, { ...display, scale: 1 });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (result) {
          set(result);
          close();
        }
      }}
    >
      <div className="setupHeading">
        <h2 id="setup-title">
          <ScanEye />
          {target === "desk" ? "Calibrate desk view" : "Calibrate sofa view"}
        </h2>
        <button type="button" onClick={close} aria-label="Cancel calibration">
          <X />
        </button>
      </div>
      <p>
        {target === "desk"
          ? "Match the angles your monitors would fill from your seat. Measure the device you’re looking at now."
          : "Match the angle the TV would fill from your sofa. Use the display you’re looking at now."}
      </p>
      <h3>1. Measure your display</h3>
      <div className="group methods">
        <button
          type="button"
          aria-pressed={fromLine}
          onClick={() => mode("line")}
        >
          Use a ruler
        </button>
        <button
          type="button"
          aria-pressed={!fromLine}
          onClick={() => mode("diagonal")}
        >
          Use diagonal
        </button>
      </div>
      {fromLine ? (
        <>
          <p>Measure the blue line from end to end with a physical ruler.</p>
          <div
            className="referenceLine"
            style={{ width: linePixels }}
            aria-hidden="true"
          />
          <Measurement
            name="Blue line length"
            value={line}
            onChange={measure}
          />
        </>
      ) : (
        <>
          <p>
            At 100% browser zoom, enter your device’s full screen diagonal,
            excluding the frame. Use a ruler instead on a split or extended
            display.
          </p>
          <Measurement name="Display diagonal" value={diag} onChange={size} />
          {display.diagonalPx > 0 && !wrongSize && mm > 0 && (
            <small>
              Scale check · The blue line should measure{" "}
              {((linePixels * mm) / display.diagonalPx).toFixed(1)} mm.
            </small>
          )}
          <div
            className="referenceLine"
            style={{ width: linePixels }}
            aria-hidden="true"
          />
        </>
      )}
      {wrongSize && (
        <p className="measureError">Check the length and selected unit.</p>
      )}
      <h3>2. Eye-to-display distance</h3>
      <p>
        Measure from your eyes to this device.{" "}
        {target === "desk"
          ? "The viewing distance in Seat is for your virtual monitors."
          : "Your virtual sofa distance stays separate."}
      </p>
      <Measurement
        name="Eye-to-display distance"
        value={eyes}
        onChange={distance}
      />
      {eyes.raw && !(eye >= 100 && eye <= 5000) && (
        <p className="measureError">Use a distance between 10 and 500 cm.</p>
      )}
      {display.scale !== 1 && (
        <p className="measureError">Reset pinch zoom before measuring.</p>
      )}
      <button className="primary" disabled={!result} type="submit">
        <Check />
        Apply calibration
      </button>
      <small>Only for this tab. Measurements are never saved or shared.</small>
    </form>
  );
}
export default function CalibrationPanel(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, show] = useState(false);
  const { value, display, set } = props;
  const active = value && sameDisplay(value.display, display);
  return (
    <div className="calibrate">
      <div className="calRow">
        <button
          className="setupButton"
          onClick={() => {
            show(true);
            dialog.current?.showModal();
          }}
        >
          <Ruler />
          {value ? "Edit calibration" : "Calibrate my display"}
        </button>
        {value && <button onClick={() => set(null)}>Turn off</button>}
      </div>
      {value && !active && (
        <p className="measureError" role="status">
          Calibration paused. Restore your previous zoom and display or measure
          again.
        </p>
      )}
      {!value && (
        <p>Use your display size and eye distance for a closer match.</p>
      )}
      {active && (
        <p>
          Keep your eyes centered on the preview.{" "}
          {props.target === "desk"
            ? "Tap a monitor size below the scene to look at that screen."
            : "Recheck after zooming or changing screens."}
        </p>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="setup-title"
        onClose={() => show(false)}
      >
        {open && <Setup {...props} close={() => dialog.current?.close()} />}
      </dialog>
    </div>
  );
}
