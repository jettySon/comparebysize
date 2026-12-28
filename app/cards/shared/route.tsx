import { areaChange } from "../../tv-format";
import { ImageResponse } from "next/og";
import { parse, screen, difference } from "../../model";

// Only screen sizes and the reference index are needed for the share image.
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const state = parse(params.toString());
  if (
    !state ||
    !params.has("sizes") ||
    [...params.keys()].some((k) => k !== "sizes" && k !== "base")
  )
    return new Response(null, { status: 400 });
  const screens = state.sizes.map((d) => screen(d));
  const ref = screens[state.base];
  const widest = Math.max(...screens.map((t) => t.w));
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#f2f6ff",
        color: "#15223c",
        width: "100%",
        height: "100%",
        padding: "54px 68px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 42,
        }}
      >
        <span style={{ color: "#145fec" }}>CompareBySize</span>
        <span>Screen area vs {ref.d}″</span>
      </div>
      {screens.map((t) => {
        const p = difference(t, ref).p;
        return (
          <div
            key={t.d}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 42,
            }}
          >
            <div style={{ display: "flex", width: 180 }}>{t.d}″</div>
            <div
              style={{
                display: "flex",
                background: "#e3eafa",
                borderRadius: 8,
                width: 540,
                height: 42,
              }}
            >
              <div
                style={{
                  display: "flex",
                  background: t === ref ? "#7348d9" : "#1462ed",
                  borderRadius: 8,
                  width: (540 * t.w) / widest,
                }}
              />
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                width: 330,
                fontSize: 36,
              }}
            >
              {t === ref ? "Baseline" : areaChange(p)}
            </div>
          </div>
        );
      })}
      <div style={{ display: "flex", color: "#536584", fontSize: 28 }}>
        Bar length shows screen width · 16:9 displays
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: {
        "X-Robots-Tag": "noindex",
        "Cache-Control": "public, max-age=86400",
      },
    },
  );
}
