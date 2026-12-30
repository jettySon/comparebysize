import type { compareTires, geometry } from "../tire-model";

type Profile = ReturnType<typeof geometry>;
type Result = ReturnType<typeof compareTires>;
function Outline({
  p,
  x,
  front,
  color,
  alternate,
}: {
  p: Profile;
  x: number;
  front: number;
  color: string;
  alternate: boolean;
}) {
  return (
    <g
      fill="none"
      stroke={color}
      strokeWidth={alternate ? 2 : 3}
      strokeDasharray={alternate ? "7 5" : undefined}
    >
      {[p.diameter, p.rim].map((d) => (
        <circle
          key={d}
          cx={x}
          cy={0}
          r={d / 2}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <rect
        x={front - p.width / 2}
        y={-p.diameter / 2}
        width={p.width}
        height={p.diameter}
        rx={p.width * 0.12}
        vectorEffect="non-scaling-stroke"
      />
    </g>
  );
}
function WheelArt({ p, color, id }: { p: Profile; color: string; id: string }) {
  const r = p.rim / 2,
    t = p.diameter / 2;
  return (
    <>
      <defs>
        <linearGradient id={id + "alloy"} x2="70%" y2="100%">
          <stop stopColor="#faffff" />
          <stop offset=".38" stopColor="#9aaabe" />
          <stop offset=".62" stopColor="#e0e8f3" />
          <stop offset="1" stopColor="#687a95" />
        </linearGradient>
        <linearGradient id={id + "rubber"} x2=".4" y2="1">
          <stop stopColor="#455268" />
          <stop offset=".6" stopColor="#1b2331" />
          <stop offset="1" stopColor="#101724" />
        </linearGradient>
      </defs>
      <circle r={t} fill={`url(#${id}rubber)`} />
      <circle
        r={t - p.sidewall * 0.15}
        stroke="#111a28"
        strokeWidth={p.sidewall * 0.13}
        strokeDasharray={t * 0.052 + " " + t * 0.018}
        fill="none"
      />
      <circle
        r={r + p.sidewall * 0.28}
        fill="none"
        stroke="#526075"
        strokeWidth={p.sidewall * 0.04}
      />
      <g transform={`scale(${r / 100})`}>
        <circle r="100" fill={`url(#${id}alloy)`} />
        <circle r="94" fill="#111928" />
        <circle r="70" fill="#59687b" stroke="#75859a" strokeWidth="4" />
        <circle r="51" fill="#283445" />
        {Array.from({ length: 10 }, (_, i) => (
          <g key={i} transform={`rotate(${36 * i})`}>
            <path
              d="M-6 -13 L-13 -96 L1 -96 L8 -16Z"
              fill={`url(#${id}alloy)`}
            />
            <path d="M-6 -13 L-13 -96 L-8 -96 L0 -16Z" fill="#65768d" />
            <circle cy="-60" cx="13" r="2.7" fill="#283445" />
          </g>
        ))}
        <circle r="24" fill="#283448" stroke="#c0cede" strokeWidth="3" />
        {[0, 72, 144, 216, 288].map((n) => (
          <circle
            key={n}
            cy="-16"
            r="3"
            fill="#c4d0e3"
            transform={`rotate(${n})`}
          />
        ))}
        <circle r="9" fill={color} stroke="white" strokeWidth="1.5" />
      </g>
    </>
  );
}
function Tread({ p, id }: { p: Profile; id: string }) {
  const w = p.width,
    h = p.diameter;
  return (
    <g transform={`translate(${-w / 2} ${-h / 2})`}>
      <defs>
        <linearGradient id={id + "tread"}>
          <stop stopColor="#101726" />
          <stop offset=".18" stopColor="#354159" />
          <stop offset=".55" stopColor="#495468" />
          <stop offset="1" stopColor="#111929" />
        </linearGradient>
        <pattern
          id={id + "blocks"}
          width={w}
          height={h / 18}
          patternUnits="userSpaceOnUse"
          viewBox="0 0 100 15"
          preserveAspectRatio="none"
        >
          <path
            d="M0 1L20 6H31L44 13M100 1L80 6H69L56 13"
            fill="none"
            stroke="#141c29"
            strokeWidth="2.8"
          />
        </pattern>
      </defs>
      <rect width={w} height={h} rx={w * 0.12} fill={`url(#${id}tread)`} />
      <rect width={w} height={h} rx={w * 0.12} fill={`url(#${id}blocks)`} />
      {[0.22, 0.43, 0.57, 0.78].map((x) => (
        <rect
          key={x}
          x={w * (x - 0.018)}
          width={w * 0.036}
          height={h}
          fill="#111b2b"
        />
      ))}
    </g>
  );
}
export function Drawing({
  result,
  overlay,
}: {
  result: Result;
  overlay: boolean;
}) {
  const { a, b } = result;
  const d = Math.max(a.diameter, b.diameter),
    w = Math.max(a.width, b.width);
  const gap = d * 0.11,
    x = gap / 2 + d / 2,
    front = d + gap * 1.5 + w / 2;
  return (
    <div className="tireVisual" data-overlay={overlay}>
      {(overlay ? [a] : [a, b]).map((p, i) => {
        const id = "tire" + i;
        const color = i ? "#007968" : "#205bd3";
        return (
          <svg
            key={id}
            className="diagram"
            role="img"
            aria-label={
              overlay
                ? "Current solid and candidate dashed, aligned at the axle"
                : (i ? "Candidate" : "Current") + " side and front profiles"
            }
            viewBox={`0 ${-d * 0.56} ${d + w + 2 * gap} ${d * 1.12}`}
          >
            {overlay ? (
              <>
                <path
                  d={`M0 0H${d + w + 2 * gap}`}
                  stroke="#a5b3c9"
                  strokeDasharray="8 8"
                  strokeWidth="2"
                />
                <Outline
                  p={a}
                  x={x}
                  front={front}
                  color="#205bd3"
                  alternate={false}
                />
                <Outline p={b} x={x} front={front} color="#007968" alternate />
              </>
            ) : (
              <>
                <path
                  d={`M0 ${d / 2}H${d + w + 2 * gap}`}
                  stroke="#c7d2e3"
                  strokeWidth={d * 0.008}
                />
                <g transform={`translate(0 ${(d - p.diameter) / 2})`}>
                  <g transform={`translate(${x} 0)`}>
                    <WheelArt p={p} color={color} id={id} />
                  </g>
                  <g transform={`translate(${front} 0)`}>
                    <Tread p={p} id={id} />
                  </g>
                  <Outline
                    p={p}
                    x={x}
                    front={front}
                    color={color}
                    alternate={!!i}
                  />
                </g>
              </>
            )}
          </svg>
        );
      })}
    </div>
  );
}
