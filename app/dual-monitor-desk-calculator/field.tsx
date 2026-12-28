import { useState } from "react";
import { units, type Unit } from "../model";
import { limits } from "../desk-model";
type Property = keyof typeof limits;
export function Field({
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
