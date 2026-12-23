import {
  useEffect,
  useLayoutEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import type { Layout } from "../desk-model";
import type { Table, Frame, Center } from "./tabletop";
import type { transparentDesk } from "./desk-ar-engine";

export type PhotoLayer = { drawOn: (ctx: CanvasRenderingContext2D) => boolean };
type Props = {
  table: Table;
  result: Layout;
  offset: Center;
  frame: Frame;
  layer?: Ref<PhotoLayer>;
};

// Draw the same fallback on the photo and in the downloaded PNG.
function outline(
  ctx: CanvasRenderingContext2D,
  { table, result, offset }: Props,
) {
  function point(p: Center, y: number) {
    const q = table.project(p.x + offset.x, y, p.z + offset.z);
    return [q.x, q.y] as const;
  }
  ctx.save();
  result.monitors.forEach((m, i) => {
    const [a, b] = [m.body[3], m.body[2]],
      top = result.screenY + m.h / 2,
      bottom = result.screenY - m.h / 2;
    function polygon(points: ReturnType<typeof point>[], fill: string) {
      ctx.beginPath();
      points.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "white";
      ctx.stroke();
    }
    polygon(
      m.foot.map((p) => point(p, 0)),
      "#222d40",
    );
    ctx.beginPath();
    ctx.moveTo(...point(m.center, 0));
    ctx.lineTo(...point(m.center, result.screenY));
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#263246";
    ctx.stroke();
    polygon(
      [point(a, top), point(b, top), point(b, bottom), point(a, bottom)],
      i ? "#6a48c7d9" : "#2465cbd9",
    );
  });
  ctx.restore();
}

// An outline preview keeps the camera tool usable without WebGL 2.
export function TablePreview({ table, result, offset, frame, layer }: Props) {
  const fallback = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof transparentDesk> | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ table, result, offset });
  const draw = useRef(() => {});
  const [state, set] = useState<"loading" | "ready" | "outline">("loading");
  useLayoutEffect(() => {
    const el = fallback.current;
    if (!el) return;
    const ctx = el.getContext("2d")!;
    ctx.clearRect(0, 0, el.width, el.height);
    outline(ctx, { table, result, offset, frame });
  }, [table, result, offset, frame, state]);
  useImperativeHandle(
    layer,
    () => ({
      drawOn(ctx) {
        if (state === "outline") {
          outline(ctx, { table, result, offset, frame });
          return true;
        }
        const gl = engine.current;
        if (!gl || !canvas.current || state !== "ready") return false;
        // WebGL may clear the drawing buffer after presenting. Render and copy
        // synchronously at photo resolution, then restore the smaller preview.
        try {
          gl.draw(table, result, offset, frame);
          ctx.drawImage(canvas.current, 0, 0);
        } finally {
          gl.draw(table, result, offset);
        }
        return true;
      },
    }),
    [state, frame, table, result, offset],
  );
  useEffect(() => {
    latest.current = { table, result, offset };
    draw.current();
  }, [table, result, offset]);
  useEffect(() => {
    const el = canvas.current!;
    let closed = false;
    function fail() {
      if (closed) return;
      el.removeEventListener("webglcontextlost", fail);
      engine.current?.dispose();
      engine.current = null;
      set("outline");
    }
    function render() {
      const renderer = engine.current;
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
        engine.current = mod.transparentDesk(el);
        render();
      })
      .catch(fail);
    return () => {
      closed = true;
      observer.disconnect();
      el.removeEventListener("webglcontextlost", fail);
      engine.current?.dispose();
      engine.current = null;
    };
  }, []);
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
          <canvas
            ref={fallback}
            width={frame.width}
            height={frame.height}
            role="img"
            aria-label="Simplified monitor outlines"
          />
          <span className="tableHint">3D unavailable · Outline preview</span>
        </>
      )}
    </>
  );
}
