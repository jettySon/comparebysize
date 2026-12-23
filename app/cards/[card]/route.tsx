import { ImageResponse } from "next/og";
import { guides } from "../../catalog";
import { difference, screen } from "../../model";
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return ["tv", ...guides.map((g) => g.pair)].map((name) => ({
    card: name + ".png",
  }));
}
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ card: string }> },
) {
  const { card } = await params;
  const guide = guides.find((g) => g.pair + ".png" === card);
  if (!guide && card !== "tv.png") return new Response(null, { status: 404 });
  const [a, b] = (guide?.sizes ?? [65, 75]).map((d) => screen(d));
  const ratio = a.w / b.w;
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        background: "#f2f6ff",
        color: "#15223c",
        padding: 68,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", width: 520 }}>
        <div style={{ display: "flex", fontSize: 38, color: "#145fec" }}>
          CompareBySize
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 80,
            letterSpacing: -4,
            lineHeight: 1.1,
            marginTop: 48,
          }}
        >
          {guide ? a.d + " vs " + b.d + " inch TV" : "TV size comparison"}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 32,
            marginTop: 32,
            color: "#455674",
          }}
        >
          {guide
            ? difference(b, a).p.toFixed(1) + "% more screen area"
            : "Compare screens in your space"}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 512,
          height: 288,
          background: "#d3e6ff",
          border: "5px solid #145fec",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 512 * ratio,
            height: 288 * ratio,
            background: "#ded9ff",
            color: "#6143cb",
            fontSize: 64,
            border: "4px dashed #7348d9",
          }}
        >
          {a.d}″
        </div>
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: -57,
            right: 0,
            fontSize: 40,
            color: "#145fec",
          }}
        >
          {b.d}″
        </div>
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
