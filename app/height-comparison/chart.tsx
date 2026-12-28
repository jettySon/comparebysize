import type { Ref } from "react";
import { findBed } from "../bed-model";
import { units } from "../model";
import { type Comparison, type Person, type result } from "../height-model";

export const colors = ["#235bce", "#087868", "#a3417b", "#9d4b17", "#6746a8"];
export const letter = (i: number) => String.fromCharCode(65 + i);
export function display(mm: number, u: Comparison["unit"]) {
  if (u === "cm")
    return (mm > 0 && mm < 1 ? "<0.1" : +(mm / 10).toFixed(1)) + " cm";
  const tenths = Math.round((mm * 10) / units.in);
  if (mm > 0 && !tenths) return "<0.1″";
  return (
    (tenths >= 120 ? Math.floor(tenths / 120) + "′ " : "") +
    (tenths % 120) / 10 +
    "″"
  );
}
export function objectName(s: Comparison) {
  switch (s.object) {
    case "bed": {
      const b = findBed(s.bed)!;
      return (
        (b.market === "custom" ? "" : b.market.toUpperCase() + " ") + b.name
      );
    }
    case "tv":
      return s.tv + "″ TV";
    case "sofa":
      return "Sofa";
    case "door":
      return "Door";
    case "custom":
      return "Object";
    default:
      return "People only";
  }
}
function PersonArt({ shape }: { shape: Person["shape"] }) {
  const shoulder = shape === "broad" ? 140 : shape === "slim" ? 105 : 121;
  const waist = shape === "broad" ? 94 : shape === "slim" ? 62 : 80;
  return (
    <>
      <ellipse cy="66" rx="49" ry="66" />
      <path
        d={`M-26 115 L-29 145 Q-${shoulder} 164 -${shoulder} 196 L-${waist} 380 Q-112 461 -87 566 L-66 725 Q-92 811 -59 952 L-87 979 Q-97 1000 -74 1000 H-23 Q-10 995 -18 953 L-11 741 L0 548 L11 741 L18 953 Q10 995 23 1000 H74 Q97 1000 87 979 L59 952 Q92 811 66 725 L87 566 Q112 461 ${waist} 380 L${shoulder} 196 Q${shoulder} 164 29 145 L26 115Z`}
      />
      {[-1, 1].map((sign) => (
        <path
          key={sign}
          transform={`scale(${sign} 1)`}
          d={`M${shoulder - 30} 175 Q${shoulder + 5} 167 ${shoulder + 4} 230 L146 495 Q162 587 129 561 L112 498 L${shoulder - 44} 262Z`}
        />
      ))}
    </>
  );
}
function ObjectArt({
  kind,
  w,
  h,
}: {
  kind: Comparison["object"];
  w: number;
  h: number;
}) {
  const r = Math.min(w, h) * 0.05;
  if (kind === "tv")
    return (
      <>
        <rect width={w} height={h} fill="#1d304b" rx={r * 0.4} />
        <rect
          x={r * 0.32}
          y={r * 0.32}
          width={w - r * 0.64}
          height={h - r * 0.64}
          rx={r * 0.2}
          fill="#96c6ea"
        />
        <path
          d={`M${r} ${h - r} L${w * 0.4} ${h * 0.35} L${w * 0.59} ${h * 0.7} L${w * 0.74} ${h * 0.48} L${w - r} ${h - r}Z`}
          fill="#497cae"
        />
        <circle cx={w * 0.76} cy={h * 0.23} r={h * 0.1} fill="#fff7cf" />
      </>
    );
  if (kind === "sofa")
    return (
      <g fill="#aa541f">
        {[0.08, 0.87].map((x) => (
          <rect
            key={x}
            x={w * x}
            y={h * 0.8}
            width={w * 0.05}
            height={h * 0.2}
          />
        ))}
        <rect width={w} height={h * 0.89} rx={r} fill="#c8753d" />
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x={w * (0.1 + i * 0.27)}
            y={h * 0.035}
            width={w * 0.26}
            height={h * 0.55}
            rx={r}
            fill="#efa76b"
          />
        ))}
        <rect
          x={w * 0.08}
          y={h * 0.56}
          width={w * 0.84}
          height={h * 0.18}
          rx={r}
          fill="#ffd09b"
        />
        {[0, 0.89].map((x) => (
          <rect
            key={x}
            x={w * x}
            y={h * 0.38}
            width={w * 0.11}
            height={h * 0.51}
            rx={r}
          />
        ))}
      </g>
    );
  return (
    <g>
      <rect width={w} height={h} rx={kind === "bed" ? r : 0} fill="#705994" />
      <rect
        x={r * 0.5}
        y={r * 0.5}
        width={w - r}
        height={h - r}
        rx={r * 0.6}
        fill="#e4ddf4"
      />
      {kind === "bed" &&
        [1, 2, 3, 4].map((i) => (
          <path
            key={i}
            d={`M${r} ${(i * h) / 5}h${w - 2 * r}`}
            stroke="#b2a0d0"
            strokeWidth={r * 0.12}
            strokeDasharray={r * 0.4}
          />
        ))}
      {kind === "door" && (
        <circle cx={w * 0.86} cy={h * 0.53} r={r} fill="#705994" />
      )}
    </g>
  );
}
export default function Chart({
  s,
  data,
  svgRef,
}: {
  s: Comparison;
  data: ReturnType<typeof result>;
  svgRef: Ref<SVGSVGElement>;
}) {
  const { items, ceiling: c, total, base } = data;
  const f = c * 0.046;
  const step = s.unit === "cm" ? 500 : units.in * 12 * (c >= 2500 ? 2 : 1);
  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      className="heightArt"
      role="img"
      aria-label="Height comparison on a common baseline. Exact dimensions in the table below."
      viewBox={`0 0 ${total} ${c * 1.26}`}
      style={{
        minWidth:
          total / c <= 2 && s.people.length <= 2
            ? 0
            : Math.round((total / c) * 255),
      }}
      fontFamily="Arial,sans-serif"
      fill="#344866"
      fontSize={f}
    >
      <rect width={total} height={c * 1.26} fill="#f6f9ff" />
      <g transform={`translate(0 ${c * 0.065})`}>
        {Array.from({ length: Math.floor(c / step) + 1 }, (_, i) => (
          <g key={i} transform={`translate(0 ${c - step * i})`}>
            <text
              x={c * 0.104}
              textAnchor="end"
              y={f * 0.34}
              fontSize={f * 0.84}
            >
              {s.unit === "cm"
                ? i * 50
                : Math.round((i * step) / (12 * units.in)) + "′"}
            </text>
            <path
              d={`M${c * 0.115} 0H${total}`}
              stroke={i ? "#d8e2f1" : "#7184a1"}
              strokeWidth={c * 0.003}
            />
          </g>
        ))}
        <text x={c * 0.02} y={-f * 0.86} fontSize={f * 0.78}>
          {s.unit}
        </text>
        {items.map(({ center, h, w }, i) => (
          <g key={i} transform={`translate(${center} 0)`}>
            {s.people[i] ? (
              <g
                fill={colors[i % colors.length]}
                transform={`translate(0 ${c - h}) scale(${h / 1000})`}
              >
                <PersonArt shape={s.people[i].shape} />
              </g>
            ) : (
              <g transform={`translate(${-w / 2} ${c - h})`}>
                <ObjectArt kind={s.object} w={w} h={h} />
              </g>
            )}
            <text
              textAnchor="middle"
              y={c + f * 1.55}
              fontWeight="bold"
              fontSize={f * 0.9}
            >
              {s.people[i]
                ? letter(i) + (s.base === i ? " · Ref" : "")
                : s.object === "bed"
                  ? "Mattress"
                  : objectName(s)}
            </text>
            <text textAnchor="middle" y={c + f * 2.95}>
              {display(h, s.unit)}
            </text>
          </g>
        ))}
        <path
          d={`M${c * 0.12} ${c - base}H${total}`}
          stroke="#253952"
          strokeDasharray={c * 0.018}
          strokeWidth={c * 0.004}
        />
      </g>
    </svg>
  );
}
