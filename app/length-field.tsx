import { useState } from "react";
import { units, type Unit } from "./model";

export function Field({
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
        aria-label={label + " in " + (unit === "in" ? "inches" : unit)}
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
