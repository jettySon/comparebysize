import type { Bed, Beds } from "../bed-model";
import { units, type Unit } from "../model";

export function measure(mm: number, unit: Unit) {
  const value = mm / units[unit];
  const n = Number(value.toFixed(2));
  return (n === 0 && value !== 0 ? "<0.01" : n) + " " + unit;
}
export function dimensions(b: Bed, unit: Unit) {
  return measure(b.width, unit).split(" ")[0] + " × " + measure(b.length, unit);
}

function Sleeper({ x, height }: { x: number; height: number }) {
  return (
    <g
      transform={`translate(${x} 0) scale(${height / 200})`}
      fill="#203457"
      opacity=".68"
    >
      <ellipse cy="13" rx="10.5" ry="13" />
      <path d="M-6 23v5l-14 5q-6 2-7 12l-5 45 2 15q4 3 6-2l1-14 5-31 2 20-4 18 4 57 4 36-2 7q0 4 5 4h5l2-10 1-38 1-38 1 38 1 38 2 10h5q5 0 5-4l-2-7 4-36 4-57-4-18 2-20 5 31 1 14q2 5 6 2l2-15-5-45q-1-10-7-12L6 28v-5Z" />
    </g>
  );
}
function Bedding({
  id,
  w,
  h,
  s,
}: {
  id: string;
  w: number;
  h: number;
  s: Beds;
}) {
  const blue = id === "a",
    count = w >= 1300 ? 2 : 1;
  const pw = Math.min((w / count) * 0.82, 670),
    ph = Math.min(h * 0.19, 395);
  return (
    <g>
      <defs>
        <linearGradient id={id + "spread"} x2=".25" y2="1">
          <stop stopColor={blue ? "#c4e2ff" : "#e4d9ff"} />
          <stop offset="1" stopColor={blue ? "#83b5f7" : "#b39aee"} />
        </linearGradient>
        <pattern
          id={id + "stitch"}
          width="210"
          height="210"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 0H210V210"
            fill="none"
            stroke="white"
            strokeOpacity=".43"
            strokeWidth="9"
          />
        </pattern>
        <clipPath id={id + "clip"}>
          <rect width={w} height={h} rx="75" />
        </clipPath>
      </defs>
      <rect
        width={w}
        height={h}
        rx="75"
        fill="#344767"
        style={{ filter: "drop-shadow(0 34px 33px #34476742)" }}
      />
      <g clipPath={`url(#${id}clip)`}>
        <rect width={w} height={h} fill={blue ? "#e5f1ff" : "#f1ebff"} />
        {Array.from({ length: count }, (_, i) => (
          <g
            key={i}
            transform={`translate(${((i + 0.5) * w) / count - pw / 2} 55)`}
          >
            <rect y="21" width={pw} height={ph} rx="75" fill="#50678a33" />
            <rect
              width={pw}
              height={ph}
              rx="75"
              fill="url(#pillow)"
              stroke="#ffffff"
              strokeWidth="9"
            />
            <rect
              x="23"
              y="23"
              width={pw - 46}
              height={ph - 46}
              rx="60"
              fill="none"
              stroke="#e0e8f4"
              strokeWidth="6"
            />
          </g>
        ))}
        <rect y={ph + 125} width={w} height={h} fill={`url(#${id}spread)`} />
        <rect y={ph + 125} width={w} height={h} fill={`url(#${id}stitch)`} />
        <rect y={ph + 160} width={w} height="142" rx="24" fill="#23306026" />
        <rect
          y={ph + 120}
          width={w}
          height="152"
          rx="24"
          fill={blue ? "#689ff1" : "#997ae6"}
        />
        <path
          d={`M0 ${ph + 245}h${w}`}
          stroke="white"
          strokeOpacity=".6"
          strokeWidth="7"
          strokeDasharray="21 13"
        />
        <rect width={w} height={h} fill="url(#edge)" />
      </g>
      <g
        transform={`translate(0 ${Math.max(0, Math.min(80, (h - s.height) / 2))})`}
      >
        {Array.from({ length: s.sleepers }, (_, i) => (
          <Sleeper key={i} x={((i + 0.5) * w) / s.sleepers} height={s.height} />
        ))}
      </g>
      {s.pet && (
        <g transform={`translate(${w / 2} ${h - 198}) scale(3.8)`}>
          <ellipse rx="48" ry="39" fill="#735135" />
          <path
            d="M-43 4Q-57-36 -10-42Q41-46 44-9Q24-20 6-3T-43 4"
            fill="#e4ac69"
          />
          <path
            d="M33 0Q52 39-19 30"
            fill="none"
            stroke="#f6cb91"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M-44 6l-1-27 14 10q9-4 18 0l13-11v28q-2 15-22 15T-44 6"
            fill="#ffdcac"
          />
          <path d="M-37 4l8 2m13 0 8-2" stroke="#472b18" strokeWidth="3" />
        </g>
      )}
    </g>
  );
}
export default function Drawing({ s }: { s: Beds }) {
  const overlay = s.view === "overlay";
  const scale = Math.min(
    (overlay ? 485 : 275) / Math.max(s.a.width, s.b.width),
    286 / Math.max(s.a.length, s.b.length, s.height),
  );
  const top = 44;
  const beds = [s.a, s.b].map((bed, i) => {
    const w = bed.width * scale,
      h = bed.length * scale,
      x = (overlay ? 350 : i ? 511 : 189) - w / 2;
    return { bed, i, w, h, x, color: i ? "#7041c5" : "#125fd9" };
  });
  return (
    <svg
      className="diagram bedDrawing"
      viewBox="0 0 700 377"
      role="img"
      aria-label={`${overlay ? "Head-centered overlay" : "Side by side"}. A, ${s.a.name}, ${dimensions(s.a, s.unit)}. B, ${s.b.name}, ${dimensions(s.b, s.unit)}.`}
    >
      <defs>
        <linearGradient id="pillow" x2="0" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".76" stopColor="#f6faff" />
          <stop offset="1" stopColor="#d2dceb" />
        </linearGradient>
        <linearGradient id="edge">
          <stop stopColor="#213675" stopOpacity=".13" />
          <stop offset=".04" stopColor="#fff" stopOpacity=".08" />
          <stop offset=".96" stopColor="#fff" stopOpacity=".08" />
          <stop offset="1" stopColor="#213675" stopOpacity=".13" />
        </linearGradient>
      </defs>
      {beds.map(({ bed, i, x, w, h, color }) =>
        overlay ? (
          <rect
            key={i}
            x={x}
            y={top}
            width={w}
            height={h}
            rx="9"
            fill={color}
            opacity=".14"
          />
        ) : (
          <g key={i} transform={`translate(${x} ${top}) scale(${scale})`}>
            <Bedding id={i ? "b" : "a"} w={bed.width} h={bed.length} s={s} />
          </g>
        ),
      )}
      {beds.map(({ bed, i, x, w, h, color }) => {
        const dimY =
          overlay && !i
            ? top - 12
            : top + Math.max(s.a.length, s.b.length, s.height) * scale + 12;
        const dimX = overlay
          ? i
            ? 350 + Math.max(beds[0].w, beds[1].w) / 2 + 14
            : 350 - Math.max(beds[0].w, beds[1].w) / 2 - 14
          : i
            ? x + w + 12
            : x - 12;
        return (
          <g key={i} fill={color}>
            <rect
              x={x}
              y={top}
              width={w}
              height={h}
              rx={overlay ? 9 : 75 * scale}
              fill="none"
              stroke={color}
              strokeWidth={overlay && !i ? 4 : 2.5}
              strokeDasharray={i ? "9 5" : undefined}
            />
            <path
              d={`M${x} ${dimY}h${w}m0 -5v10m${-w} -10v10 M${dimX} ${top}v${h}m-5 0h10m-10 ${-h}h10`}
              stroke={color}
              opacity=".7"
              fill="none"
              strokeWidth="1.5"
            />
            <text x={x + w / 2} y={dimY + (overlay && !i ? -9 : 24)}>
              {overlay ? (i ? "B · " : "A · ") : ""}
              {measure(bed.width, s.unit)}
            </text>
            <text
              transform={`translate(${dimX + (i ? 23 : -9)} ${top + h / 2}) rotate(${i ? 90 : -90})`}
            >
              {measure(bed.length, s.unit)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
