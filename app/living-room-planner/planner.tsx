"use client";
import { linkParams } from "../link-params";
import { useReady } from "../use-ready";
import Link from "next/link";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  ArrowLeft,
  Share2,
  RotateCcw,
  CircleAlert,
  CheckCircle2,
  Footprints,
  Move,
  ArrowUpRight,
} from "lucide-react";
import {
  fromTV,
  readLiving,
  livingQuery,
  report,
  toTV,
  type Living,
  type Report,
} from "../living-model";
import { seatAngle } from "../studio-model";
import { screen, encode, units, type Unit } from "../model";
import { rugPath, bedPath, deskPath, movingPath, heightPath } from "../catalog";
import { DeviceSave } from "../saved";
import { measure } from "../bed-size-comparison/drawing";
import { Editor, formNames, type Tab } from "./editor";
import { Stage, type Tools } from "./stage";
const AR = lazy(() => import("./sofa-ar"));
const invalid = "This layout link is invalid. Showing an example room.";
const messages: Record<Report["problems"][number], string> = {
  sofaWall:
    "The sofa extends beyond the room. Adjust the distance, offset or size.",
  rugWall: "The rug extends beyond a wall.",
  tableWall: "The table extends beyond a wall.",
  cabinetWall: "The media console is wider than the room.",
  tableSofa: "Coffee table and sofa conflict.",
  cabinetSofa: "The sofa overlaps the console.",
  cabinetTable: "The table overlaps the console.",
  doorSofa: "The sofa blocks the door.",
  doorTable: "The table blocks the door.",
  doorCabinet: "The media console blocks the door.",
  doorTV: "The TV overlaps the doorway.",
  windowDoor: "The window overlaps the doorway.",
  tvWall: "The screen extends beyond the TV wall.",
  tvLow: "The screen reaches below the console top.",
  tvStand: "The illustrated TV feet extend past the console.",
};
const decode = (raw: string) => {
  const q = new URLSearchParams(raw);
  return q.has("couch") ? readLiving(q) : null;
};
const title = (s: Living) =>
  formNames[s.form] + " · " + measure(s.sw, s.unit) + " · " + s.tv + "″ TV";

function Status({ s, r, change }: Tools) {
  const fmt = (n: number) => measure(n, s.unit);
  const blocked = s.entry && !r.route;
  return (
    <div className="livingStatus" aria-live="polite">
      {r.problems.length ? (
        r.problems.map((p) => (
          <div key={p} className="livingFlag danger">
            <CircleAlert />
            {messages[p]}
            {p === "tableSofa" && r.tableGap !== null
              ? " " + fmt(Math.abs(r.tableGap)) + " overlap."
              : ""}
          </div>
        ))
      ) : (
        <div className={"livingFlag" + (blocked ? " warn" : "")}>
          {blocked ? <CircleAlert /> : <CheckCircle2 />}
          {blocked
            ? fmt(s.path) + " path blocked. Move furniture or reduce the width."
            : s.entry
              ? fmt(s.path) + " path clear from the door to the sofa."
              : "No furniture conflicts."}
          {s.entry && s.camera !== "flat" && (
            <button onClick={() => change({ camera: "flat" })}>
              <Footprints />
              See plan
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function Results({ s, r }: Tools) {
  const fmt = (n: number) => measure(n, s.unit);
  const stats = [
    ["TV distance", fmt(s.distance)],
    [
      "Table gap",
      r.tableGap === null
        ? "Off"
        : r.tableGap < 0
          ? "Overlap"
          : fmt(r.tableGap),
    ],
    ["Behind sofa", fmt(r.side.back)],
    ["Side gaps", fmt(r.side.left) + " / " + fmt(r.side.right)],
  ];
  return (
    <section className="livingResults" aria-label="Layout checks">
      <dl>
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>
        {s.camera === "room" ? (
          <>
            <Move />
            Drag the sofa, table or rug. Drag empty space to rotate.
          </>
        ) : s.camera === "flat" ? (
          "Drag furniture to move it. The blue dot marks your seat."
        ) : (
          "64° horizontal camera. Apparent size depends on your display."
        )}
      </p>
    </section>
  );
}
export default function Planner({
  start,
  adjusted,
}: {
  start: Living | null;
  adjusted: boolean;
}) {
  const ready = useReady();
  const [s, set] = useState(start ?? fromTV());
  const [tab, setTab] = useState<Tab>("sofa");
  const [notice, say] = useState(
    !start
      ? invalid
      : adjusted
        ? "The planner uses TV distances of 1–9.2 m and center heights up to 4 m. Your values were adjusted."
        : "",
  );
  const [link, show] = useState("");
  const [ar, preview] = useState(false);
  useEffect(() => {
    function back() {
      const value = readLiving(linkParams(location.search));
      set(value ?? fromTV());
      say(value ? "" : invalid);
      show("");
      preview(false);
    }
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  function update(next: Living, replace = false) {
    const url = "?" + livingQuery(next);
    set(next);
    say("");
    show("");
    if (location.search === url) return;
    if (replace) history.replaceState(null, "", url);
    else history.pushState(null, "", url);
  }
  function change(patch: Partial<Living>, replace = false) {
    update({ ...s, ...patch }, replace);
  }
  async function share() {
    const url = location.origin + location.pathname + "?" + livingQuery(s);
    show("");
    say("");
    if (navigator.share) {
      try {
        await navigator.share({ title: "My living room layout", url });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      say("Layout link copied.");
    } catch {
      show(url);
    }
  }
  const r = report(s),
    tools = { s, r, change };
  const delivery = new URLSearchParams({
    kind: "sofa",
    length: String(s.sw),
    depth: String(
      Number(
        (
          s.sd + (r.parts.length > 1 && s.form !== "recliner" ? s.reach : 0)
        ).toFixed(4),
      ),
    ),
    height: "950",
    ...(s.entry ? { doorWidth: String(s.door.size), doorHeight: "2030" } : {}),
    unit: s.unit,
  });
  const compare = "/?" + encode(toTV(s)) + "#living=" + livingQuery(s);
  const fmt = (v: number) => measure(v, s.unit);
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between">
          <Link href="/" aria-label="CompareBySize home">
            <strong>
              <i />
              CompareBy<span>Size</span>
            </strong>
          </Link>
          <a href={compare} className="livingBack">
            <ArrowLeft />
            TV comparison
          </a>
          <button
            className="primary"
            disabled={!ready}
            onClick={share}
            aria-label="Share layout"
          >
            <Share2 />
            Share
          </button>
        </div>
      </header>
      <main className="wrap living">
        <div className="livingHeading">
          <h1>Living room planner</h1>
          <div className="group" aria-label="Units">
            {(Object.keys(units) as Unit[]).map((unit) => (
              <button
                key={unit}
                disabled={!ready}
                aria-pressed={s.unit === unit}
                onClick={() => change({ unit })}
              >
                {unit}
              </button>
            ))}
          </div>
          <button
            disabled={!ready}
            aria-label="Reset layout"
            onClick={() => {
              update(fromTV());
              setTab("sofa");
            }}
          >
            <RotateCcw />
            <span>Reset</span>
          </button>
        </div>
        <noscript>
          Enable JavaScript to edit your room and open 3D views.
        </noscript>
        {notice && <p role="status">{notice}</p>}
        {link && (
          <label>
            Copy layout link
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
          </label>
        )}
        <a
          className="inline-flex min-h-11 items-center gap-1 text-blue-700"
          href={rugPath + "?" + livingQuery(s)}
        >
          Compare rugs for this sofa <ArrowUpRight />
        </a>
        <fieldset className="livingGrid" disabled={!ready}>
          <div className="livingStage">
            <Stage {...tools} select={setTab} />
            <Status {...tools} />
          </div>
          <Results {...tools} />
          <Editor
            {...tools}
            tab={tab}
            setTab={setTab}
            ar={() => preview(true)}
          />
        </fieldset>
        <div className="livingInfo">
          <section>
            <h2>Will this sofa fit?</h2>
            <a href={movingPath + "?" + delivery}>
              Check delivery fit <ArrowUpRight />
            </a>
            <p>
              Uses the full footprint with recliners closed. Replace the example{" "}
              {fmt(950)} height with your measured height.
            </p>
            <p>
              Your {fmt(s.width)} × {fmt(s.depth)} room has a {fmt(s.sw)} wide
              sofa. Its total depth is{" "}
              {fmt(s.sd + (r.parts.length > 1 ? s.reach : 0))}. The eye position
              is 65% of the body depth from the front edge.
            </p>
            <p>
              Check the narrowest table gap as well as the side gaps. The path
              test moves a square of the chosen width to the center of the front
              edge, with the door fully open. Rugs are flat. Exact fits count.
              The default path width is an example. Allow extra space for people
              to turn.
            </p>
            <p>
              Door swings cover 90°. The drawing assumes a door height of{" "}
              {fmt(2030)}, a wall-centered 16:9 screen and a console height of{" "}
              {fmt(410)}. Decorations and installation allowances are excluded.
              Verify actual dimensions before buying.
            </p>
          </section>
          <section>
            <h2>Compare from your seat</h2>
            <table aria-label="TV viewing angles">
              <thead>
                <tr>
                  <th>TV</th>
                  <th>Width</th>
                  <th>Angle</th>
                </tr>
              </thead>
              <tbody>
                {s.sizes.map((tv) => {
                  const size = screen(tv);
                  return (
                    <tr key={tv} aria-current={s.tv === tv}>
                      <th scope="row">{tv}″</th>
                      <td>{fmt(size.w)}</td>
                      <td>
                        {seatAngle(size.w, s.distance, r.eyeX).toFixed(1)}°
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <a href={compare}>
              Open TV comparison <ArrowUpRight />
            </a>
            <p>
              Use Living room on the TV page to bring a new screen back into
              this layout. On mobile, tap Sofas.
              {Math.abs(r.eyeX) > 800
                ? " The TV tool limits side offsets to 80 cm."
                : ""}
              {s.depth < s.distance + 800
                ? " Its room extends at least 80 cm behind the seat."
                : ""}
            </p>
          </section>
        </div>
        <DeviceSave
          state={s}
          storageKey="cbs-living"
          serialize={livingQuery}
          deserialize={decode}
          title={title}
          restore={(value) => {
            update(value);
            setTab("sofa");
            document.querySelector(".livingHeading")?.scrollIntoView();
          }}
        />
        <nav aria-label="More comparisons">
          <a href={compare}>TVs</a>
          <a href={bedPath}>Beds</a>
          <a href={deskPath}>Dual monitors</a>
        </nav>
        {ar && (
          <Suspense fallback={<p role="status">Loading AR…</p>}>
            <AR
              s={s}
              close={() => preview(false)}
              plan={() => {
                preview(false);
                change({ camera: "flat" });
              }}
            />
          </Suspense>
        )}
        <a
          className="inline-flex min-h-11 items-center text-blue-700 underline"
          href={heightPath + "?object=sofa&width=" + s.sw}
        >
          Compare this sofa with your height
        </a>
      </main>
    </>
  );
}
