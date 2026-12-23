import type { Desk, Layout } from "../desk-model";

// Original, two-tone landscape. The wallpaper is decorative, the frame,
// panel and foot outlines are all drawn from the same projected corners.
function Wallpaper({ right }: { right: boolean }) {
  return (
    <svg
      viewBox="0 0 400 240"
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      height="100%"
    >
      <rect
        width="400"
        height="240"
        fill={right ? "url(#sunset)" : "url(#sunrise)"}
      />
      <circle cx={right ? 252 : 155} cy="96" r="38" fill="#fff7dc" />
      <path
        fill="#fff"
        opacity=".55"
        d="M62 41h80l-62 2H51zM270 75h70l-43 2h-58zM157 92h42l-72 2z"
      />
      <g transform={right ? "translate(400 0) scale(-1 1)" : undefined}>
        <path
          fill={right ? "#ba88c6" : "#739fea"}
          d="M0 118L50 87 83 103 105 92 132 107 151 99 173 113 232 69 248 77 261 70 299 96 350 58 400 74V240H0Z"
        />
        <path
          fill="#fef2f6"
          opacity=".72"
          d="M190 100l42-31 16 8 13-7 19 13-18-6-15 10-14-10-16 15 1-7z"
        />
        <path
          fill={right ? "#8758ae" : "#437bd2"}
          d="M0 74L84 121 107 116 151 133 177 134 232 111 272 120 340 90 400 79V240H0Z"
        />
        <path
          fill={right ? "#503d91" : "#2654a2"}
          d="M0 95Q65 124 108 130T192 153L273 137 326 109 400 99V240H0Z"
        />
        <path
          fill={right ? "#372766" : "#162e69"}
          d="M0 143L60 151Q134 160 169 172Q243 192 400 114V240H0Z"
        />
        <path
          fill={right ? "#211a4c" : "#0b1d48"}
          d="M0 157Q105 179 170 209L237 191Q320 181 400 144V240H0Z"
        />
        {Array.from({ length: 58 }, (_, i) => {
          const x = i * 7;
          return (
            <path
              key={i}
              fill={right ? "#211a4c" : "#0b1d48"}
              d="M0 0l-4 13h2l-5 11h3l-6 13h20L4 24h3L2 13h2Z"
              transform={`translate(${x} ${187 - Math.abs(x - 180) * 0.29 - ((i * 23) % 17)}) scale(${0.95 + ((i * 11) % 13) / 20})`}
            />
          );
        })}
      </g>
    </svg>
  );
}

export default function Drawing({
  desk,
  result,
  measure,
}: {
  desk: Desk;
  result: Layout;
  measure: (n: number) => string;
}) {
  const top = desk.view === "top";
  const { width, depth, centerX, rear, monitors, height, collision } = result;
  const occupied = Math.max(width, desk.width);
  const extent = top ? Math.max(depth, desk.depth) : height + 90;
  const k = Math.min(624 / occupied, 300 / extent);
  const x = (value: number) => 360 + (value - centerX) * k;
  const y = (value: number) => 223 + (value - rear - extent / 2) * k;
  const base = 223 + (extent * k) / 2;
  const deskLeft = 360 - (desk.width * k) / 2;
  const dimY = 223 - (extent * k) / 2 - 20;
  const border = result.fits ? "#224375" : "#b23b1c";
  return (
    <svg
      className="deskArt"
      viewBox="0 0 720 424"
      role="img"
      aria-label={`${top ? "Top" : "Front"} view. ${desk.left.diagonal} and ${desk.right.diagonal} inch monitors occupy ${measure(width)} by ${measure(depth)}.`}
    >
      <defs>
        <linearGradient id="sunrise" x2="0" y2="1">
          <stop stopColor="#2968d7" />
          <stop offset=".5" stopColor="#a3e2ff" />
        </linearGradient>
        <linearGradient id="sunset" x2="0" y2="1">
          <stop stopColor="#7356de" />
          <stop offset=".52" stopColor="#ffb59a" />
        </linearGradient>
        <linearGradient id="wood" x2="0" y2="1">
          <stop stopColor="#f3dfc9" />
          <stop offset="1" stopColor="#dfba94" />
        </linearGradient>
        <linearGradient id="metal">
          <stop stopColor="#1e2a3f" />
          <stop offset=".5" stopColor="#526176" />
          <stop offset="1" stopColor="#253147" />
        </linearGradient>
      </defs>
      <g fill={border} textAnchor="middle" fontSize="24" fontWeight="800">
        <path
          d={`M${360 - (width * k) / 2} ${dimY}h${width * k}m0 -7v14m${-width * k} -14v14`}
          stroke={border}
          strokeWidth="1.8"
        />
        <text x="360" y={dimY - 11}>
          {measure(width)}
        </text>
      </g>
      {top ? (
        <>
          <rect
            x={deskLeft}
            y={y(rear)}
            width={desk.width * k}
            height={desk.depth * k}
            rx="6"
            fill="url(#wood)"
            stroke="#c09771"
            strokeWidth="2"
          />
          {result.front > 0 && (
            <rect
              x={deskLeft}
              y={y(rear + depth)}
              width={desk.width * k}
              height={result.front * k}
              rx="4"
              fill="#fff"
              opacity=".48"
            />
          )}
          <path
            d={`M${deskLeft} ${y(rear + depth)}h${desk.width * k}`}
            stroke="#895b3b"
            strokeDasharray="8 5"
            strokeWidth="2"
          />
          <path
            d={`M690 ${y(rear)}v${depth * k}m7 0h-14m14 ${-depth * k}h-14`}
            stroke={border}
            strokeWidth="2"
          />
          <text
            transform={`translate(709 ${y(rear + depth / 2)}) rotate(90)`}
            textAnchor="middle"
            fill={border}
            fontWeight="800"
            fontSize="20"
          >
            {measure(depth)}
          </text>
        </>
      ) : (
        <g>
          <rect
            x={deskLeft}
            y={base}
            width={desk.width * k}
            height="16"
            rx="3"
            fill="url(#wood)"
            stroke="#c09771"
          />
          {[0.06, 0.94].map((pos) => (
            <rect
              key={pos}
              x={deskLeft + (desk.width * k - 18) * pos}
              y={base + 16}
              width="18"
              height="44"
              fill="url(#metal)"
            />
          ))}
        </g>
      )}
      {monitors.map((m, i) => {
        const color = i ? "#6742c6" : "#145fec";
        const cx = x(m.center.x);
        const footW = (m.standWidth * m.c + m.standDepth * m.s) * k;
        const faceW = m.w * m.c * k,
          faceH = m.h * k;
        const fx = x((m.body[2].x + m.body[3].x) / 2) - faceW / 2;
        const fy = base - (height / 2 + 90) * k - faceH / 2;
        const points = (shape: typeof m.foot) =>
          shape.map((p) => x(p.x) + "," + y(p.z)).join(" ");
        return top ? (
          <g key={i}>
            <polygon
              points={points(m.foot)}
              fill={collision ? "#e14429" : "#3d4a60"}
              fillOpacity=".85"
              stroke={collision ? "#ab220e" : "#25304a"}
              strokeWidth="2"
            />
            <polygon fill="#152136" points={points(m.body)} />
            <polyline
              points={points(m.body.slice(2))}
              stroke={color}
              strokeWidth="4"
            />
            <circle
              cx={cx}
              cy={y(m.center.z)}
              r="22"
              fill={color}
              stroke="white"
              strokeWidth="2"
            />
            <text
              x={cx}
              y={y(m.center.z) + 7}
              fontSize="20"
              fontWeight="800"
              textAnchor="middle"
              fill="white"
            >
              {m.angle}°
            </text>
          </g>
        ) : (
          <g key={i}>
            <rect
              x={cx - 24 * k}
              y={fy + faceH / 2}
              width={48 * k}
              height={base - fy - faceH / 2}
              fill="url(#metal)"
            />
            <rect
              x={cx - footW / 2}
              y={base - 6}
              width={footW}
              height="6"
              rx="2"
              fill={collision ? "#c34429" : "#233047"}
            />
            <rect
              x={x(Math.min(...m.body.map((p) => p.x)))}
              y={fy}
              width={faceW + m.thickness * m.s * k}
              height={faceH}
              rx="3"
              fill="#47556a"
            />
            <rect
              x={fx}
              y={fy}
              width={faceW}
              height={faceH}
              rx="3"
              fill="#131e30"
            />
            <svg
              x={fx + m.bezel * m.c * k}
              y={fy + m.bezel * k}
              width={faceW - 2 * m.bezel * m.c * k}
              height={faceH - 2 * m.bezel * k}
            >
              <Wallpaper right={i === 1} />
            </svg>
            {faceW > 78 && faceH > 52 && (
              <g transform={`translate(${fx + faceW / 2} ${fy + faceH / 2})`}>
                <rect
                  x="-39"
                  y="-21"
                  width="78"
                  height="42"
                  rx="12"
                  fill="#0e183b"
                  opacity=".82"
                />
                <text
                  textAnchor="middle"
                  fill="white"
                  fontWeight="800"
                  y="9"
                  fontSize={String(m.diagonal).length > 3 ? 21 : 26}
                >
                  {m.diagonal}″
                </text>
              </g>
            )}
          </g>
        );
      })}
      <text
        x="360"
        y={base + 38}
        fontSize="21"
        fontWeight="750"
        fill="#455674"
        textAnchor="middle"
      >
        {top ? "Front edge" : "Desk · " + measure(desk.width)}
      </text>
    </svg>
  );
}
