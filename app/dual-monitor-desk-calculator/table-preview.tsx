import { useEffect, useRef, useState } from "react";
import type { Layout } from "../desk-model";
import type { Table, Frame, Center } from "./tabletop";
import type { transparentDesk } from "./desk-ar-engine";

type Props = { table: Table; result: Layout; offset: Center; frame: Frame };

// An outline preview keeps the camera tool usable without WebGL 2.
export function TablePreview({ table, result, offset, frame }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ table, result, offset });
  const draw = useRef(() => {});
  const [state, set] = useState<"loading" | "ready" | "outline">("loading");
  useEffect(() => {
    latest.current = { table, result, offset };
    draw.current();
  }, [table, result, offset]);
  useEffect(() => {
    let renderer: ReturnType<typeof transparentDesk> | undefined;
    const el = canvas.current!;
    let closed = false;
    function fail() {
      if (closed) return;
      el.removeEventListener("webglcontextlost", fail);
      renderer?.dispose();
      renderer = undefined;
      set("outline");
    }
    function render() {
      if (!renderer || closed) return;
      const { table, result, offset } = latest.current;
      try {
        renderer.draw(table, result, offset);
        set("ready");
      } catch {
        fail();
      }
    }
    draw.current = render;
    const observer = new ResizeObserver(render);
    observer.observe(el);
    el.addEventListener("webglcontextlost", fail);
    import("./desk-ar-engine")
      .then((mod) => {
        if (closed) return;
        renderer = mod.transparentDesk(el);
        render();
      })
      .catch(fail);
    return () => {
      closed = true;
      observer.disconnect();
      el.removeEventListener("webglcontextlost", fail);
      renderer?.dispose();
    };
  }, []);
  function point(p: Center, y: number) {
    const hit = table.project(p.x + offset.x, y, p.z + offset.z);
    return hit.x + "," + hit.y;
  }
  return (
    <>
      <canvas
        ref={canvas}
        hidden={state === "outline"}
        data-render={state}
        aria-label="Two monitors on your desk"
      />
      {state === "loading" && <span className="tableHint">Preparing 3D…</span>}
      {state === "outline" && (
        <>
          <svg
            className="deskArt"
            viewBox={`0 0 ${frame.width} ${frame.height}`}
            role="img"
            aria-label="Simplified monitor outlines"
          >
            {result.monitors.map((m, i) => {
              const [a, b] = [m.body[3], m.body[2]],
                top = result.screenY + m.h / 2,
                bottom = result.screenY - m.h / 2;
              return (
                <g key={i} stroke="white" strokeWidth="2">
                  <polygon
                    fill="#222d40"
                    points={m.foot.map((p) => point(p, 0)).join(" ")}
                  />
                  <polyline
                    stroke="#263246"
                    strokeWidth="7"
                    points={[
                      point(m.center, 0),
                      point(m.center, result.screenY),
                    ].join(" ")}
                  />
                  <polygon
                    fill={i ? "#6a48c7d9" : "#2465cbd9"}
                    points={[
                      point(a, top),
                      point(b, top),
                      point(b, bottom),
                      point(a, bottom),
                    ].join(" ")}
                  />
                </g>
              );
            })}
          </svg>
          <span className="tableHint">3D unavailable · Outline preview</span>
        </>
      )}
    </>
  );
}
