import { doorGeometry, type Rect } from "../furniture-model";
import type { rugScene, RugResult } from "../rug-model";
type Scene = ReturnType<typeof rugScene>;

export function Plan({
  scene,
  result,
  extent,
  id,
}: {
  scene: Scene;
  result: RugResult;
  extent: { w: number; d: number };
  id: string;
}) {
  const { width, depth, parts, stands, table, door, avoid, bed } = scene;
  const r = result.rect,
    alt = id === "B",
    tone = alt ? "#23695e" : "#2554a9",
    wash = alt ? "#b5dfcf" : "#bfd6ff";
  const h = door && doorGeometry(door, scene),
    pad = extent.w * 0.045;
  const box = (p: Rect) => ({ x: p.x, y: p.y, width: p.w, height: p.d });
  const main = parts[0];
  const cushion = (p: Rect, i: number) => (
    <rect
      key={i}
      {...box(p)}
      fill="#fcfaf6"
      stroke="#625347"
      strokeWidth="14"
      rx="52"
    />
  );
  return (
    <svg
      className="diagram rugPlan"
      role="img"
      aria-label={
        id + " rug under " + (bed ? "bed" : "sofa") + " in floor plan"
      }
      viewBox={[-pad, -pad, extent.w + 2 * pad, extent.d + 2 * pad].join(" ")}
    >
      <defs>
        <pattern
          id={"floor" + id}
          width="780"
          height="180"
          patternUnits="userSpaceOnUse"
        >
          <rect
            width="780"
            height="180"
            fill="#f4ebdf"
            stroke="#e5d9c9"
            strokeWidth="7"
          />
        </pattern>
        <pattern
          id={"weave" + id}
          width="260"
          height="260"
          patternUnits="userSpaceOnUse"
        >
          <rect width="260" height="260" fill={wash} />
          <path
            d="M0 130 130 0 260 130 130 260Z M75 130 130 75 185 130 130 185Z"
            stroke={tone}
            strokeOpacity=".23"
            fill="none"
            strokeWidth="12"
          />
        </pattern>
      </defs>
      <rect
        width={width}
        height={depth}
        fill={"url(#floor" + id + ")"}
        stroke="#475267"
        strokeWidth="45"
      />
      <rect
        {...box(r)}
        fill={"url(#weave" + id + ")"}
        stroke={tone}
        strokeWidth="32"
        strokeDasharray={alt ? "78 32" : undefined}
      />
      <rect
        x={r.x + 66}
        y={r.y + 66}
        width={r.w - 132}
        height={r.d - 132}
        fill="none"
        stroke={tone}
        strokeWidth="12"
      />
      {[...avoid, ...stands].map((p, i) => (
        <rect
          key={i}
          {...box(p)}
          fill="#b48762"
          stroke="#73563d"
          strokeWidth="16"
          rx="24"
        />
      ))}
      {parts.map(cushion)}
      {bed ? (
        <>
          <rect
            x={main.x + 28}
            y={main.d * 0.32}
            width={main.w - 56}
            height={main.d * 0.66}
            rx="55"
            fill="#d4c9b9"
          />
          <path
            d={`M${main.x + 30} ${main.d * 0.43}h${main.w - 60}`}
            stroke="#ae9c8a"
            strokeWidth="22"
          />
          {[0, 1].map((i) =>
            cushion(
              {
                x: main.x + main.w * (0.055 + i * 0.47),
                y: main.d * 0.06,
                w: main.w * 0.42,
                d: main.d * 0.21,
              },
              i,
            ),
          )}
        </>
      ) : (
        <>
          {[0, 1, 2].map((i) =>
            cushion(
              {
                x: main.x + main.w * (0.06 + i * 0.3),
                y: main.y + 40,
                w: main.w * 0.28,
                d: main.d * 0.7,
              },
              i,
            ),
          )}
          {table && (
            <rect
              {...box(table)}
              rx="110"
              fill="#c18e63"
              stroke="#76533b"
              strokeWidth="18"
            />
          )}
        </>
      )}
      {h && door && (
        <g
          transform={`matrix(${h.ux} ${h.uy} ${h.vx} ${h.vy} ${h.x} ${h.y})`}
          stroke="#a04f18"
          strokeWidth="22"
        >
          {!door.out && (
            <path
              d={`M0 0H${door.size}A${door.size} ${door.size} 0 0 1 0 ${door.size}Z`}
              fill="#ffbe6560"
              strokeDasharray="40 20"
            />
          )}
          <path d={`M0 0H${door.size}`} strokeWidth="54" />
        </g>
      )}
    </svg>
  );
}
