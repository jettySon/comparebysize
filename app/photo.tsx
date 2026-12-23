import {
  useState,
  useRef,
  useLayoutEffect,
  useEffect,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  Camera,
  LockKeyhole,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Download,
  Undo2,
  RotateCcw,
  ImagePlus,
  Scan,
} from "lucide-react";
import { signal } from "./usage";
import { valid } from "./model";
import { project, usable, type Point } from "./projection";
import { openPhoto, savePreview } from "./photo-file";
import { draw, magnify } from "./photo-canvas";

type Props = { lab: boolean; sizes: number[]; baseline: number };
const names = ["top left", "top right", "bottom right", "bottom left"];
const moves = [
  { name: "Left", x: -1, y: 0, Icon: ArrowLeft },
  { name: "Up", x: 0, y: -1, Icon: ArrowUp },
  { name: "Down", x: 0, y: 1, Icon: ArrowDown },
  { name: "Right", x: 1, y: 0, Icon: ArrowRight },
];
function goTo(id: string) {
  const el = document.getElementById(id);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: "start" });
}
export default function PhotoPanel(props: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
      image?.close();
    },
    [image],
  );
  async function load(file: File) {
    const ticket = ++request.current;
    setBusy(true);
    setError("");
    try {
      const bitmap = await openPhoto(file);
      if (request.current === ticket) setImage(bitmap);
      else bitmap.close();
    } catch (e) {
      if (request.current === ticket)
        setError(
          e instanceof Error && e.message.startsWith("Choose a JPEG")
            ? e.message
            : "Couldn’t open this photo. Try a different JPEG or PNG.",
        );
    } finally {
      if (request.current === ticket) setBusy(false);
    }
  }
  return (
    <section
      className="photo"
      aria-label="Photo preview"
      id="photo"
      tabIndex={-1}
    >
      <div className="photoTitle">
        <h2>
          <Camera />
          Preview in your photo
        </h2>
        {image && (
          <button
            className="removePhoto"
            onClick={() => {
              setImage(null);
              goTo("photo");
            }}
          >
            <Trash2 />
            Remove photo
          </button>
        )}
      </div>
      <p className="private">
        <LockKeyhole />
        Your photo stays on this device. Shared links exclude photos and corner
        positions.
      </p>
      {image ? (
        <Editor {...props} image={image} />
      ) : (
        <>
          <div className="photoStart">
            <div className="photoSketch" aria-hidden="true">
              <div>TV</div>
            </div>
            <div>
              <h3>Have a TV in place?</h3>
              <p>
                Choose a photo showing all four corners of the screen. Try a
                different size on the same wall.
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() => picker.current?.click()}
              >
                <ImagePlus />
                {busy ? "Opening photo…" : "Choose photo"}
              </button>
              <input
                type="file"
                ref={picker}
                hidden
                accept="image/jpeg,image/png"
                aria-label="Room photo"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void load(file);
                }}
              />
              <small>JPEG or PNG · Up to 20 MB and 25 MP</small>
              {error && (
                <p className="photoError" role="alert">
                  {error}
                </p>
              )}
            </div>
          </div>
        </>
      )}
      <button className="wallLink" onClick={() => goTo("wall-planner")}>
        No TV in the photo? Use wall dimensions <ArrowDown />
      </button>
    </section>
  );
}

type Stage = "confirm" | "mark" | "preview";
type Snapshot = { points: Point[]; active: number };
function Editor({
  image,
  sizes,
  baseline,
  lab,
}: Props & { image: ImageBitmap }) {
  const [stage, step] = useState<Stage>("confirm");
  const [diagonal, setSize] = useState(String(baseline));
  const [choice, choose] = useState<number | null>(null);
  const [points, setPoints] = useState<Point[]>([]);
  const [active, select] = useState(0);
  const [history, remember] = useState<Snapshot[]>([]);
  const [cursor, place] = useState<Point | null>(null);
  const [exporting, saving] = useState(false);
  const [failed, fail] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lens = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    point: Point;
    before: Snapshot;
  } | null>(null);
  const current = Number(diagonal);
  const candidates = [...new Set([current, ...sizes])];
  const target =
    choice !== null && candidates.includes(choice)
      ? choice
      : (candidates[1] ?? current);
  const marking = stage === "mark",
    preview = stage === "preview";
  const projected = preview ? project(points, current, target) : null;
  const outside = projected?.some(
    (p) => p.x < 0 || p.y < 0 || p.x > image.width || p.y > image.height,
  );
  const selected = cursor ?? points[active];
  const ready = usable(points);
  const next = names[points.length];
  const instruction = next
    ? "Tap the " + next + " corner"
    : "Check the four corners";
  useEffect(() => {
    if (canvas.current) draw(canvas.current, image, points, projected);
    if (lens.current && selected) magnify(lens.current, image, selected);
  }, [image, points, projected, selected, stage]);

  useLayoutEffect(() => {
    goTo("photo-work");
    if (marking) canvas.current?.focus({ preventScroll: true });
  }, [stage, marking]);

  function advance(to: Stage) {
    if (to === "mark") signal(lab, "corner_marking_started");
    if (to === "preview") signal(lab, "room_preview_completed");
    step(to);
    place(null);
    fail(false);
  }
  function store(before: Snapshot = { points, active }) {
    remember((list) => [...list.slice(-49), before]);
  }
  function undo() {
    const last = history.at(-1);
    if (!last) return;
    remember(history.slice(0, -1));
    setPoints(last.points);
    select(last.active);
    place(null);
  }
  function clamp(x: number, y: number) {
    return {
      x: Math.min(image.width, Math.max(0, x)),
      y: Math.min(image.height, Math.max(0, y)),
    };
  }
  function position(e: React.MouseEvent) {
    const rect = canvas.current!.getBoundingClientRect();
    return clamp(
      ((e.clientX - rect.left) * image.width) / rect.width,
      ((e.clientY - rect.top) * image.height) / rect.height,
    );
  }
  function add(p: Point) {
    if (points.length >= 4) return;
    store();
    setPoints([...points, p]);
    select(points.length);
    place(null);
  }
  function replace(index: number, p: Point) {
    setPoints((list) => list.map((old, i) => (i === index ? p : old)));
  }
  function nudge(index: number, x: number, y: number) {
    const p = points[index];
    if (!p) return;
    store();
    place(null);
    select(index);
    replace(index, clamp(p.x + x, p.y + y));
  }
  function key(e: KeyboardEvent, index?: number) {
    const move = moves.find((m) => e.key === "Arrow" + m.name);
    if (move) {
      e.preventDefault();
      const stride = e.shiftKey ? 10 : 1;
      if (index !== undefined || points.length === 4)
        nudge(index ?? active, move.x * stride, move.y * stride);
      else {
        const p = cursor ?? { x: image.width / 2, y: image.height / 2 };
        place(clamp(p.x + move.x * stride, p.y + move.y * stride));
      }
    } else if (
      index === undefined &&
      points.length < 4 &&
      ["Enter", " "].includes(e.key)
    ) {
      e.preventDefault();
      add(cursor ?? { x: image.width / 2, y: image.height / 2 });
    }
  }
  function movePoint(e: PointerEvent<HTMLButtonElement>, index: number) {
    const start = drag.current;
    if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const p = position(e);
    replace(
      index,
      clamp(start.point.x + p.x - start.x, start.point.y + p.y - start.y),
    );
  }
  async function download() {
    if (!canvas.current || !projected) return;
    saving(true);
    fail(false);
    try {
      await savePreview(
        canvas.current,
        current +
          "″ original (dashed)  /  " +
          target +
          "″ preview (solid) · Estimate",
      );
      signal(lab, "image_exported");
    } catch {
      fail(true);
    } finally {
      saving(false);
    }
  }
  return (
    <div id="photo-work" tabIndex={-1}>
      <div className="photoSteps">
        {["TV size", "Corners", "Preview"].map((label, i) => (
          <span
            key={label}
            aria-current={
              i === ["confirm", "mark", "preview"].indexOf(stage)
                ? "step"
                : undefined
            }
          >
            {i + 1}. {label}
          </span>
        ))}
      </div>
      <div className="photoGrid">
        <div className="photoSurface">
          {marking && <h3 aria-live="polite">{instruction}</h3>}
          <div
            className="photoFrame"
            style={{
              width: "min(100%, " + (image.width / image.height) * 52 + "svh)",
            }}
          >
            <canvas
              width={image.width}
              height={image.height}
              ref={canvas}
              aria-label={marking ? instruction : "Room photo"}
              tabIndex={marking ? 0 : undefined}
              aria-describedby={marking ? "photo-help" : undefined}
              onClick={(e) => {
                if (marking) add(position(e));
              }}
              onKeyDown={(e) => {
                if (marking) key(e);
              }}
            />
            {marking &&
              points.map((p, i) => (
                <button
                  key={i}
                  className="pin"
                  aria-label={"Adjust " + names[i]}
                  aria-pressed={i === active && !cursor}
                  style={{
                    left: (p.x / image.width) * 100 + "%",
                    top: (p.y / image.height) * 100 + "%",
                  }}
                  onKeyDown={(e) => key(e, i)}
                  onClick={() => {
                    select(i);
                    place(null);
                  }}
                  onPointerDown={(e) => {
                    if (!e.isPrimary) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    drag.current = {
                      ...position(e),
                      point: p,
                      before: { points, active },
                    };
                    select(i);
                    place(null);
                  }}
                  onPointerMove={(e) => movePoint(e, i)}
                  onLostPointerCapture={() => {
                    if (drag.current && drag.current.before.points !== points)
                      store(drag.current.before);
                    drag.current = null;
                  }}
                >
                  <span>{i + 1}</span>
                </button>
              ))}
            {marking && cursor && (
              <span
                className="crosshair"
                style={{
                  left: (cursor.x / image.width) * 100 + "%",
                  top: (cursor.y / image.height) * 100 + "%",
                }}
              >
                +
              </span>
            )}
          </div>
          {preview && (
            <div className="photoLegend">
              <span>{current}″ original</span>
              <span>{target}″ preview</span>
            </div>
          )}
        </div>
        <div className="photoTools">
          {stage === "confirm" && (
            <>
              <h3>What size is the TV in this photo?</h3>
              <p>Use the diagonal of the visible screen, without the frame.</p>
              <div className="photoSizes">
                {sizes.map((n) => (
                  <button
                    key={n}
                    onClick={() => setSize(String(n))}
                    aria-pressed={current === n}
                  >
                    {n}″
                  </button>
                ))}
              </div>
              <label>
                TV in photo
                <input
                  value={diagonal}
                  inputMode="decimal"
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setSize(e.target.value.replace(",", "."))}
                />
                in
              </label>
              {!valid(diagonal) && (
                <p className="photoError">
                  Enter 1–300 inches, up to two decimal places.
                </p>
              )}
              <button
                className="primary"
                disabled={!valid(diagonal)}
                onClick={() => advance("mark")}
              >
                <Scan />
                Mark corners
              </button>
            </>
          )}
          {marking && (
            <>
              <p id="photo-help">
                Mark the screen clockwise, inside the frame. Drag a point or use
                the arrows to fine-tune it.
              </p>
              <div className="fineTune">
                <canvas
                  ref={lens}
                  width="200"
                  height="200"
                  aria-label="Magnified corner"
                  hidden={!selected}
                />
                <div>
                  {selected && <h3>{cursor ? "New point" : names[active]}</h3>}
                  <div className="moveKeys">
                    {moves.map(({ name, x, y, Icon }) => (
                      <button
                        key={name}
                        aria-label={"Move " + name.toLowerCase()}
                        disabled={!selected}
                        onClick={() =>
                          cursor
                            ? place(clamp(cursor.x + x, cursor.y + y))
                            : nudge(active, x, y)
                        }
                      >
                        <Icon />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="photoActions">
                <button disabled={!history.length} onClick={undo}>
                  <Undo2 />
                  Undo
                </button>
                <button
                  disabled={!points.length}
                  onClick={() => {
                    store();
                    setPoints([]);
                    select(0);
                    place(null);
                  }}
                >
                  <RotateCcw />
                  Start over
                </button>
              </div>
              {!next && !ready && (
                <p className="photoError" role="alert">
                  Move the points apart. Start at the top left and go clockwise
                  without crossing edges.
                </p>
              )}
              <button
                className="primary"
                disabled={!ready}
                onClick={() => advance("preview")}
              >
                Preview TVs
                <ArrowRight />
              </button>
              <button onClick={() => advance("confirm")}>
                Change {current}″ reference
              </button>
              <details>
                <summary>Keyboard controls</summary>Focus the photo and move
                with the arrow keys. Hold Shift for larger steps. Press Enter to
                place each corner. Tab to a numbered point and use arrows to
                adjust it.
              </details>
            </>
          )}
          {preview && (
            <>
              <h3>Try a screen size</h3>
              <div className="photoSizes">
                {candidates.map((n) => (
                  <button
                    key={n}
                    aria-pressed={target === n}
                    onClick={() => choose(n)}
                  >
                    {n}″
                  </button>
                ))}
              </div>
              <div aria-live="polite">
                {!projected ? (
                  <p className="photoError">
                    This angle is too steep for the selected size. Check the
                    corners or use a straighter photo.
                  </p>
                ) : (
                  <>
                    {outside && (
                      <p className="photoError">
                        Part of the new screen is outside the photo.
                      </p>
                    )}
                    {target < current && (
                      <p className="photoError">
                        The original TV is still visible around the smaller
                        preview.
                      </p>
                    )}
                    <p>
                      Centered on the same plane as your {current}″ screen. This
                      16:9 estimate excludes the frame and mounting space.
                    </p>
                  </>
                )}
              </div>
              <button
                className="primary"
                disabled={!projected || exporting}
                onClick={download}
              >
                <Download />
                Save image
              </button>
              {failed && (
                <p className="photoError" role="alert">
                  Couldn’t save the image. Try a smaller photo.
                </p>
              )}
              <button onClick={() => advance("mark")}>
                <Scan />
                Edit corners
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
