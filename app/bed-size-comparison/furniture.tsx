import { passage } from "../passage";
import { useRef, useState, type PointerEvent } from "react";
import {
  Archive,
  DoorOpen,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
  PanelsTopLeft,
  Table2,
  X,
} from "lucide-react";
import type { Bedroom, Footprint } from "../bedroom-model";
import {
  analyze,
  doorGeometry,
  horizontal,
  newItem,
  pieces,
  place,
  placeDoor,
  sample,
  wallLength,
  walls,
  type Item,
  type Layout,
  type Analysis,
  type ObjectId,
  type Furniture,
} from "../furniture-model";
import { units, type Unit } from "../model";
import { drawerTravel, fronts } from "../storage-model";
import { measure } from "./drawing";

const labels: Record<ObjectId | "door", string> = {
  bed: "Bed",
  wardrobe: "Wardrobe",
  nightstand: "Nightstand",
  second: "Nightstand 2",
  desk: "Desk",
  door: "Door",
};
const icons = {
  wardrobe: PanelsTopLeft,
  nightstand: Archive,
  second: Archive,
  desk: Table2,
  door: DoorOpen,
};
const letters = { wardrobe: "W", nightstand: "N", second: "2", desk: "D" };
const tones = {
  wardrobe: "#906140",
  nightstand: "#246962",
  second: "#246962",
  desk: "#365e97",
};
export type EditorProps = {
  room: Bedroom;
  route: [number, number][] | null;
  f: Footprint;
  layout: Layout;
  analysis: Analysis;
  selected: Item | null;
  select: (key: Item | null) => void;
  change: (patch: Partial<Bedroom>, replace?: boolean) => void;
  unit: Unit;
};
function Length({
  label,
  n,
  min = 0,
  max,
  unit,
  edit,
}: {
  label: string;
  n: number;
  min?: number;
  max: number;
  unit: Unit;
  edit: (n: number) => void;
}) {
  const [error, warn] = useState(false);
  const display = String(Number((n / units[unit]).toFixed(3)));
  return (
    <div>
      <label>
        {label} ({unit})
        <input
          key={display + unit}
          aria-label={label + " in " + (unit === "in" ? "inches" : unit)}
          inputMode="decimal"
          defaultValue={display}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.value = display;
            if (e.key === "Escape" || e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={(e) => {
            const value = e.target.value.trim().replace(",", ".");
            if (value === display) {
              warn(false);
              return;
            }
            const mm = /^\d{1,5}(\.\d{1,3})?$/.test(value)
              ? (Math.round(+value * 1000) * (units[unit] * 10)) / 10000
              : -1;
            if (mm < min || mm > max + 1e-7) {
              warn(true);
              e.target.value = display;
              return;
            }
            warn(false);
            edit(mm);
          }}
        />
      </label>
      {error && (
        <p role="alert">
          Use {Math.ceil((min / units[unit]) * 1000) / 1000}–
          {Math.floor(((max + 1e-7) / units[unit]) * 1000) / 1000} {unit}.
        </p>
      )}
    </div>
  );
}
function toggleStorage(layout: Layout, open: boolean) {
  const next = { ...layout };
  for (const key of pieces) {
    const p = layout[key];
    if (p)
      next[key] = {
        ...p,
        drawerOpen: open,
        ...(key === "wardrobe" ? { doorsOpen: open } : {}),
      };
  }
  return next;
}
function openingLabel(k: ObjectId, drawer: boolean) {
  return labels[k] + (drawer ? " drawer" : "");
}
function StorageBar({
  layout,
  analysis,
  f,
  unit,
  change,
  route,
  room,
}: EditorProps) {
  if (!analysis.storage.length) return null;
  const count =
    analysis.storage.filter((o) => o.drawer).length +
    Number(!!layout.wardrobe?.doorsOpen);
  const total = analysis.storage.length + Number(!!layout.wardrobe);
  const closed = toggleStorage(layout, false);
  const baseline = count > 0 ? analyze(closed, f) : analysis;
  const clearWhenClosed =
    count > 0 &&
    layout.door &&
    !route &&
    !baseline.bad.size &&
    passage(f, closed, room.pathWidth, room.destination);
  const changed = (["left", "right", "foot"] as const).filter(
    (side) => analysis.gaps[side] < baseline.gaps[side] - 1e-7,
  );
  return (
    <div className="storageBar">
      <div className="bedRow">
        <strong>{layout.wardrobe ? "Doors & drawers" : "Drawers"}</strong>
        <button
          disabled={count === 0}
          onClick={() => change({ layout: closed })}
        >
          Close all
        </button>
        <button
          disabled={count === total}
          onClick={() => change({ layout: toggleStorage(layout, true) })}
        >
          Open all
        </button>
      </div>
      <div aria-live="polite">
        {count === 0
          ? "All closed"
          : "Open · " +
            analysis.storage
              .flatMap(({ key, drawer }) => [
                ...(key === "wardrobe" && layout.wardrobe?.doorsOpen
                  ? ["Wardrobe doors"]
                  : []),
                ...(drawer ? [labels[key] + " drawer"] : []),
              ])
              .join(", ")}
        {changed.map((side) => {
          const source = analysis.gapSources[side];
          return (
            <div key={side} className="gapChange">
              {side[0].toUpperCase() + side.slice(1)} gap ·{" "}
              {measure(baseline.gaps[side], unit)} →{" "}
              {measure(analysis.gaps[side], unit)}
              {source && (
                <span>
                  {" "}
                  ({labels[source.key]} {source.part})
                </span>
              )}
            </div>
          );
        })}
        {clearWhenClosed && (
          <div className="gapChange">
            The {measure(room.pathWidth, unit)} path is clear with all storage
            closed.
          </div>
        )}
      </div>
    </div>
  );
}
function StorageFields({
  piece,
  wardrobe,
  unit,
  edit,
}: {
  piece: Furniture;
  wardrobe: boolean;
  unit: Unit;
  edit: (patch: Partial<Furniture>) => void;
}) {
  const front = piece.front ?? "pair";
  const width = piece.turn % 2 ? piece.d : piece.w;
  return (
    <div className="storageFields">
      {wardrobe && (
        <>
          <div className="bedFields">
            <label>
              Wardrobe doors
              <select
                value={front}
                onChange={(e) =>
                  edit({ front: fronts[e.target.selectedIndex] })
                }
              >
                <option value="pair">Double</option>
                <option value="left">Left hinge</option>
                <option value="right">Right hinge</option>
                <option value="sliding">Sliding</option>
              </select>
            </label>
            <button
              aria-pressed={!!piece.doorsOpen}
              onClick={() => edit({ doorsOpen: !piece.doorsOpen })}
            >
              <PanelsTopLeft />
              {piece.doorsOpen ? "Close doors" : "Open doors"}
            </button>
          </div>
          <p>
            {front === "sliding"
              ? "Panels slide within the wardrobe."
              : "90° swing · " +
                measure(width / (front === "pair" ? 2 : 1), unit) +
                " per door. Hinges as you face the wardrobe."}
          </p>
        </>
      )}
      <div className="bedFields">
        <Length
          label="Drawer travel"
          n={drawerTravel(piece)}
          min={1}
          max={2000}
          unit={unit}
          edit={(pull) => edit({ pull })}
        />
        <button
          aria-pressed={!!piece.drawerOpen}
          onClick={() => edit({ drawerOpen: !piece.drawerOpen })}
        >
          <Archive />
          {piece.drawerOpen ? "Close drawer" : "Open drawer"}
        </button>
      </div>
      <p>
        {wardrobe ? "The lower drawer opens separately. " : ""}Measure from the
        closed front to the fully open drawer.
        {!piece.pull &&
          " Default travel is 80% of depth, up to " + measure(350, unit) + "."}
      </p>
    </div>
  );
}

export function FurnitureEditor(props: EditorProps & { hidePathFields?: boolean }) {
  const { route, room, f, layout, analysis, selected, select, change, unit } =
    props;
  const key = selected && layout[selected] ? selected : null;
  const piece = key && key !== "door" ? layout[key] : undefined,
    door = key === "door" ? layout.door : undefined;
  const empty = !Object.keys(layout).length;
  function choose(k: Item) {
    if (!layout[k])
      change({ layout: { ...layout, ...newItem(k, f) }, camera: "plan" });
    select(k === key ? null : k);
  }
  function edit(patch: Partial<Furniture>) {
    if (piece && key)
      change({
        layout: { ...layout, [key]: place({ ...piece, ...patch }, f) },
      });
  }
  function remove() {
    const next = { ...layout };
    if (key) delete next[key];
    change({ layout: next });
    select(null);
  }
  function showPlan() {
    if (room.camera !== "plan") change({ camera: "plan" });
    requestAnimationFrame(() => {
      const el = document.getElementById("bedroom-plan");
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
    });
  }
  const from = door && horizontal(door) ? "left" : "top";
  return (
    <div className="furnish">
      <StorageBar {...props} />
      <div aria-live="polite">
        {" "}
        {analysis.collisions.map(({ a, b, w, d, drawerA, drawerB }) => (
          <div className="itemClash" key={a + b + drawerA + drawerB}>
            {openingLabel(a, drawerA)} and {openingLabel(b, drawerB)} overlap by{" "}
            {measure(w, unit)} × {measure(d, unit)}.
          </div>
        ))}
        {analysis.swingConflicts.map((k) => (
          <div key={"swing" + k} className="itemClash">
            Wardrobe door swing{" "}
            {k === "door"
              ? "overlaps the room door swing."
              : k === "wall"
                ? "extends beyond the room."
                : "hits " + openingLabel(k, analysis.swingDrawers.has(k)) + "."}
          </div>
        ))}
        {analysis.drawerWalls.map((k) => (
          <div key={k + "drawer"} className="itemClash">
            {labels[k]} drawer extends beyond the room.
          </div>
        ))}
        {analysis.outside.map((k) => (
          <div className="itemClash" key={k}>
            {labels[k]} extends beyond the room.
          </div>
        ))}
        {analysis.blocked.map((k) => (
          <div className="itemClash" key={k + "door"}>
            {openingLabel(k, analysis.drawerBlocks.has(k))} blocks the door{" "}
            {layout.door?.out ? "opening" : "swing"}.
          </div>
        ))}
      </div>
      <div className="bedRow">
        <h3>Furniture &amp; door</h3>
        {empty ? (
          <button
            onClick={() => {
              select(null);
              change({ layout: sample(f), camera: "plan" });
            }}
          >
            Try layout
          </button>
        ) : (
          <button
            onClick={() => {
              select(null);
              change({ layout: {} });
            }}
          >
            Clear items
          </button>
        )}
      </div>
      <div className="furnishTools">
        {(["wardrobe", "nightstand", "desk", "door"] as const).map((k) => {
          const Icon = icons[k];
          return (
            <button
              key={k}
              aria-pressed={key === k}
              aria-label={
                (layout[k] ? "Edit " : "Add ") + labels[k].toLowerCase()
              }
              onClick={() => choose(k)}
              data-added={!!layout[k]}
            >
              <Icon />
              {labels[k]}
              {layout[k] ? <Pencil /> : <Plus />}
            </button>
          );
        })}
      </div>
      {(layout.nightstand || layout.second) && (
        <button
          className="otherStand"
          aria-pressed={key === "second"}
          onClick={() => choose("second")}
        >
          {layout.second ? <Pencil /> : <Plus />}
          {layout.second ? "Edit second nightstand" : "Add second nightstand"}
        </button>
      )}
      {key && (
        <div className="pieceEditor">
          <div className="bedRow">
            <h4>{labels[key]}</h4>
            {piece && (
              <button
                onClick={() =>
                  edit({
                    w: piece.d,
                    d: piece.w,
                    turn: ((piece.turn + 1) % 4) as Furniture["turn"],
                  })
                }
              >
                <RotateCw />
                Rotate 90°
              </button>
            )}
            <button
              aria-label={"Remove " + labels[key].toLowerCase()}
              onClick={remove}
            >
              <Trash2 />
            </button>
            <button aria-label="Close editor" onClick={() => select(null)}>
              <X />
            </button>
          </div>
          {piece && (
            <div className="bedFields" key={key}>
              <Length
                label="Item width"
                n={piece.w}
                min={150}
                max={4000}
                unit={unit}
                edit={(w) => edit({ w })}
              />
              <Length
                label="Item depth"
                n={piece.d}
                min={150}
                max={4000}
                unit={unit}
                edit={(d) => edit({ d })}
              />
              <Length
                label="From left"
                n={piece.x}
                max={Math.max(0, f.width - piece.w)}
                unit={unit}
                edit={(x) => edit({ x })}
              />
              <Length
                label="From top"
                n={piece.y}
                max={Math.max(0, f.depth - piece.d)}
                unit={unit}
                edit={(y) => edit({ y })}
              />
            </div>
          )}
          {piece && (
            <StorageFields
              key={"storage" + key}
              piece={piece}
              wardrobe={key === "wardrobe"}
              unit={unit}
              edit={edit}
            />
          )}
          {piece && (piece.doorsOpen || piece.drawerOpen) && (
            <button className="checkStorage" onClick={showPlan}>
              {analysis.bad.size
                ? "Review conflicts"
                : layout.door
                  ? route
                    ? "Path clear"
                    : "Path blocked"
                  : "Check gaps"}{" "}
              · See plan
            </button>
          )}
          {door && (
            <>
              <div className="bedFields">
                <label>
                  Door wall
                  <select
                    value={door.wall}
                    onChange={(e) =>
                      change({
                        layout: {
                          ...layout,
                          door: placeDoor(
                            { ...door, wall: walls[e.target.selectedIndex] },
                            f,
                          ),
                        },
                      })
                    }
                  >
                    {walls.map((w) => (
                      <option key={w} value={w}>
                        {w[0].toUpperCase() + w.slice(1)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Hinge
                  <select
                    value={door.end ? "end" : "start"}
                    onChange={(e) =>
                      change({
                        layout: {
                          ...layout,
                          door: { ...door, end: e.target.value === "end" },
                        },
                      })
                    }
                  >
                    <option value="start">
                      {horizontal(door) ? "Left" : "Top"}
                    </option>
                    <option value="end">
                      {horizontal(door) ? "Right" : "Bottom"}
                    </option>
                  </select>
                </label>
                <Length
                  label="Door width"
                  unit={unit}
                  n={door.size}
                  min={400}
                  max={1200}
                  edit={(size) =>
                    change({
                      layout: {
                        ...layout,
                        door: placeDoor({ ...door, size }, f),
                      },
                    })
                  }
                />
                <Length
                  label={"From " + from}
                  unit={unit}
                  n={door.offset}
                  max={wallLength(door, f) - door.size}
                  edit={(offset) =>
                    change({ layout: { ...layout, door: { ...door, offset } } })
                  }
                />
              </div>
              <div className="bedRow">
                <h4>Opens</h4>
                <div className="bedSwitch">
                  {["Inward", "Outward"].map((label, i) => (
                    <button
                      key={label}
                      aria-pressed={door.out === !!i}
                      onClick={() =>
                        change({
                          layout: { ...layout, door: { ...door, out: !!i } },
                        })
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          <p>
            {door
              ? "Drag the opening along its wall. Offsets start at the edge of the opening."
              : "Drag in Floor plan or enter distances from the walls to the item’s top-left corner."}
          </p>
        </div>
      )}
      {!empty && !key && (
        <p>
          Drag items in Floor plan or choose an item to edit its dimensions.
        </p>
      )}
      {layout.door && !props.hidePathFields && (
        <div className="routeFields">
          <div className="bedFields">
            <Length
              label="Path width"
              min={150}
              max={1500}
              unit={unit}
              n={room.pathWidth}
              edit={(pathWidth) => change({ pathWidth })}
            />
            <label>
              Door to
              <select
                aria-label="Path destination"
                value={room.destination}
                onChange={(e) =>
                  change({
                    destination: e.target.value as Bedroom["destination"],
                  })
                }
              >
                <option value="foot">Foot of bed</option>
                <option value="left">Left side</option>
                <option value="right">Right side</option>
              </select>
            </label>
          </div>
          <p>
            Tests a square of this width from the open door to the midpoint of
            the chosen edge. Exact fits count.{" "}
            {analysis.bad.size || !f.fits
              ? "Resolve conflicts to test the path."
              : route
                ? "The shaded path shows the space used."
                : "Try a smaller width or move the furniture."}
          </p>
          <button className="showPath" onClick={showPlan}>
            View floor plan
          </button>
        </div>
      )}
    </div>
  );
}

export function SpaceList({
  layout,
  analysis,
  unit,
}: {
  layout: Layout;
  analysis: Analysis;
  unit: Unit;
}) {
  const first = analysis.spaces[0];
  return (
    <>
      {first && (
        <details className="gapList">
          <summary>
            Closest pair · {labels[first.a]} &amp; {labels[first.b]} ·{" "}
            {measure(first.gap, unit)}
          </summary>
          <p>
            Shortest edge or corner distances. Touching edges leave zero space.
          </p>
          {analysis.spaces.map(({ a, b, gap }) => (
            <div key={a + b} className="bedRow">
              {labels[a]} ↔ {labels[b]}
              <span>{measure(gap, unit)}</span>
            </div>
          ))}
        </details>
      )}
      <p>
        Side and foot gaps measure the narrowest space between the bed and a
        facing edge.{" "}
        {layout.door &&
          (layout.door.out
            ? "Outward doors check the opening only."
            : "The shaded area checks a 90° inward swing.")}{" "}
        Open drawers use the full front width. Free floor excludes furniture and
        extended drawers. Dashed arcs check the full swing. Gaps and paths use
        doors at 90°. Handles, panel thickness and height differences are
        ignored.
      </p>
    </>
  );
}
export function PlanItems({
  route,
  room,
  f,
  layout,
  analysis,
  selected,
  select,
  change,
  scale,
  x,
  y,
}: EditorProps & { scale: number; x: number; y: number }) {
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    layout: Layout;
    changed: boolean;
  } | null>(null);
  const handlers = {
    onPointerDown: (e: PointerEvent<SVGGElement>) => {
      const key = e.currentTarget.dataset.item as Item;
      if (!e.isPrimary || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      select(key);
      drag.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        layout,
        changed: false,
      };
    },
    onPointerMove: (e: PointerEvent<SVGGElement>) => {
      const key = e.currentTarget.dataset.item as Item;
      const start = drag.current;
      if (!start || start.id !== e.pointerId) return;
      const factor = e.currentTarget.getScreenCTM()?.a;
      if (!factor) return;
      const dx = (e.clientX - start.x) / factor,
        dy = (e.clientY - start.y) / factor;
      const door = start.layout.door;
      if (key === "door" && door)
        change(
          {
            layout: {
              ...start.layout,
              door: placeDoor(
                {
                  ...door,
                  offset: door.offset + (horizontal(door) ? dx : dy),
                },
                f,
              ),
            },
          },
          start.changed,
        );
      else if (key !== "door") {
        const p = start.layout[key]!;
        change(
          {
            layout: {
              ...start.layout,
              [key]: place({ ...p, x: p.x + dx, y: p.y + dy }, f),
            },
          },
          start.changed,
        );
      }
      start.changed = true;
    },
    onLostPointerCapture: () => {
      drag.current = null;
    },
  };
  const door = layout.door,
    g = door && doorGeometry(door, f);
  const ink = analysis.doorBlocked ? "#bc3525" : "#086d60";
  const size = door?.size ?? 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {route && (
        <g aria-hidden="true" pointerEvents="none" className="walkRoute">
          <polyline
            points={route.map((p) => p.join(",")).join(" ")}
            fill="none"
            stroke="#14ad92"
            strokeOpacity=".18"
            strokeWidth={room.pathWidth}
            strokeLinejoin="miter"
            strokeLinecap="square"
          />
          <polyline
            points={route.map((p) => p.join(",")).join(" ")}
            fill="none"
            stroke="#087360"
            strokeWidth={3 / scale}
            strokeDasharray={`${6 / scale} ${4 / scale}`}
          />
          {[route[0], route[route.length - 1]].map(([cx, cy], i) => (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={5 / scale}
              fill="#057662"
              stroke="white"
              strokeWidth={2 / scale}
            />
          ))}
        </g>
      )}
      {door && g && (
        <g className="moveItem" data-item="door" {...handlers}>
          <g
            transform={`matrix(${g.ux} ${g.uy} ${g.vx} ${g.vy} ${g.x} ${g.y})`}
            stroke={ink}
          >
            {!door.out && (
              <path
                d={`M0 0 H${size} A${size} ${size} 0 0 1 0 ${size}Z`}
                fill={ink}
                fillOpacity=".16"
                strokeDasharray={`${5 / scale} ${4 / scale}`}
                strokeWidth={2 / scale}
              />
            )}
            <path d={`M0 0H${size}`} stroke="white" strokeWidth={10 / scale} />
            <path
              d={door.out ? `M0 0H${size}` : `M0 ${size}V0H${size}`}
              fill="none"
              strokeWidth={(selected === "door" ? 5 : 3) / scale}
            />
            <path
              d={`M0 0H${size}`}
              stroke="transparent"
              strokeWidth={38 / scale}
            />
            <circle r={6 / scale} fill="white" strokeWidth={3 / scale} />
          </g>
        </g>
      )}
      <defs>
        <clipPath id="storageFloor">
          <rect width={f.width} height={f.depth} />
        </clipPath>
      </defs>
      <g clipPath="url(#storageFloor)" pointerEvents="none">
        {analysis.storage.map(
          ({ key, drawer, swings, x, y, ux, uy, vx, vy, width }) => {
            const color = analysis.bad.has(key) ? "#bf3522" : tones[key];
            const pull = drawerTravel(layout[key]!);
            return (
              <g key={key} stroke={color} fill={color}>
                {drawer && (
                  <g
                    data-drawer={key}
                    transform={`matrix(${ux} ${uy} ${vx} ${vy} ${x} ${y})`}
                  >
                    <rect
                      width={width}
                      height={pull}
                      fillOpacity=".29"
                      strokeWidth={2 / scale}
                    />
                    <path
                      d={`M${width * 0.3} ${pull * 0.8}h${width * 0.4}`}
                      strokeWidth={4 / scale}
                      strokeLinecap="round"
                    />
                  </g>
                )}
                {swings.map(({ x, y, ux, uy, vx, vy, radius: r }, i) => (
                  <g
                    key={i}
                    data-swing={i}
                    transform={`matrix(${ux} ${uy} ${vx} ${vy} ${x} ${y})`}
                  >
                    <path
                      d={`M0 0 H${r} A${r} ${r} 0 0 1 0 ${r}Z`}
                      fillOpacity=".16"
                      strokeDasharray={`${5 / scale} ${3 / scale}`}
                      strokeWidth={2 / scale}
                    />
                    <path d={`M0 0 V${r}`} strokeWidth={5 / scale} />
                    <circle r={4 / scale} />
                  </g>
                ))}
              </g>
            );
          },
        )}
      </g>
      {pieces.map((k) => {
        const p = layout[k];
        if (!p) return null;
        const color = analysis.bad.has(k) ? "#b43724" : tones[k];
        const fs = Math.min(20 / scale, p.w * 0.68, p.d * 0.65);
        return (
          <g
            key={k}
            className="moveItem"
            data-item={k}
            {...handlers}
            transform={`translate(${p.x} ${p.y})`}
          >
            <rect
              width={p.w}
              height={p.d}
              rx={4 / scale}
              fill={color}
              fillOpacity=".88"
              stroke={selected === k ? "#115ff1" : color}
              strokeWidth={(selected === k ? 4 : 2) / scale}
            />
            <g
              transform={`translate(${p.w / 2} ${p.d / 2}) rotate(${p.turn * 90})`}
            >
              <path
                d={`M${-(p.turn % 2 ? p.d : p.w) * 0.32} ${(p.turn % 2 ? p.w : p.d) * 0.38}h${(p.turn % 2 ? p.d : p.w) * 0.64}`}
                stroke="#fff"
                strokeOpacity=".75"
                strokeWidth={2 / scale}
              />
            </g>
            {k === "wardrobe" && p.front === "sliding" && p.doorsOpen && (
              <path
                transform={`translate(${p.w / 2} ${p.d / 2}) rotate(${p.turn * 90})`}
                d={`M0 ${(p.turn % 2 ? p.w : p.d) * 0.28}h${(p.turn % 2 ? p.d : p.w) * 0.32}`}
                stroke="white"
                strokeWidth={3 / scale}
              />
            )}
            <text
              x={p.w / 2}
              y={p.d / 2 + fs * 0.32}
              fontSize={fs}
              fill="white"
            >
              {letters[k]}
            </text>
            {analysis.bad.has(k) && (
              <g>
                <circle cx={p.w} cy="0" r={10 / scale} fill="#bc3525" />
                <text x={p.w} y={6 / scale} fontSize={18 / scale} fill="white">
                  !
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}
