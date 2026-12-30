"use client";
import { turnRect } from "../furniture-model";
import { linkParams } from "../link-params";
import { useReady } from "../use-ready";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  BedDouble,
  Box,
  Columns2,
  Layers,
  PawPrint,
  RotateCcw,
  Share2,
  UsersRound,
  ArrowUpRight,
  ArrowDown,
} from "lucide-react";
import { finderQuery, fromComparison } from "../bed-finder";
import { rugPath, finderPath, bedPath, deskPath, heightPath } from "../catalog";
import {
  bedDifference,
  bedKey,
  bedQuery,
  customBed,
  findBed,
  initialBeds,
  markets,
  readBeds,
  type Bed,
  type Beds,
} from "../bed-model";
import { units, type Unit } from "../model";
import { RoomSettings, RoomPreview } from "./bedroom";
import { roomSize, adjustRoom, type Bedroom } from "../bedroom-model";
import Drawing, { measure, dimensions } from "./drawing";

const shortcuts = [
  ["Full vs Queen", "us-full", "us-queen"],
  ["Queen vs King", "us-queen", "us-king"],
  ["King vs California King", "us-king", "us-cal-king"],
  ["US vs UK King", "us-king", "uk-king"],
  ["Twin vs Twin XL", "us-twin", "us-twin-xl"],
];
function customNumber(mm: number, unit: Unit) {
  return String(Number((mm / units[unit]).toFixed(3)));
}
function CustomFields({
  label,
  bed,
  unit,
  change,
}: {
  label: string;
  bed: Bed;
  unit: Unit;
  change: (bed: Bed) => void;
}) {
  const [error, warn] = useState("");
  return (
    <div className="bedFields">
      {(["width", "length"] as const).map((field) => (
        <label key={field}>
          {field === "width" ? "Width" : "Length"} ({unit})
          <input
            aria-label={label + " " + field + " in " + unit}
            inputMode="decimal"
            key={bed[field]}
            defaultValue={customNumber(bed[field], unit)}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key === "Escape")
                e.currentTarget.value = customNumber(bed[field], unit);
              if (e.key === "Enter" || e.key === "Escape")
                e.currentTarget.blur();
            }}
            onBlur={(e) => {
              const str = e.target.value.trim().replace(",", ".");
              if (str === customNumber(bed[field], unit)) return;
              const n = /^\d{1,4}(\.\d{1,3})?$/.test(str)
                ? Number((Number(str) * units[unit]).toFixed(4))
                : 0;
              const result =
                field === "width"
                  ? customBed(n, bed.length)
                  : customBed(bed.width, n);
              if (result) {
                warn("");
                change(result);
              } else {
                e.target.value = customNumber(bed[field], unit);
                warn(
                  "Restored " +
                    field +
                    ". Use " +
                    measure(field === "width" ? 600 : 1200, unit) +
                    " to " +
                    measure(3000, unit) +
                    " with up to 3 decimals.",
                );
              }
            }}
          />
        </label>
      ))}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function Selector({
  bed,
  label,
  unit,
  change,
}: {
  bed: Bed;
  label: string;
  unit: Unit;
  change: (bed: Bed) => void;
}) {
  const country = markets.find((m) => m.id === bed.market);
  return (
    <div className={"bedChoice bed" + label}>
      <div className="bedName">
        <span>{label}</span>
        {dimensions(bed, unit)}
      </div>
      <select
        aria-label={label + " country"}
        value={bed.market}
        onChange={(e) => {
          const market = markets.find((m) => m.id === e.target.value);
          if (!market) return change(customBed(bed.width, bed.length)!);
          const next =
            market.sizes.find((s) => s.id === bed.id) ??
            market.sizes.reduce((best, s) =>
              Math.abs(s.width - bed.width) < Math.abs(best.width - bed.width)
                ? s
                : best,
            );
          change({ ...next, market: market.id });
        }}
      >
        {markets.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
        <option value="custom">Custom size</option>
      </select>
      {country ? (
        <select
          aria-label={label + " mattress size"}
          value={bed.id}
          onChange={(e) => change(findBed(country.id + "-" + e.target.value)!)}
        >
          {country.sizes.map((size) => (
            <option key={size.id} value={size.id}>
              {size.name}
            </option>
          ))}
        </select>
      ) : (
        <CustomFields
          label={label}
          bed={bed}
          change={change}
          unit={unit}
          key={unit}
        />
      )}
    </div>
  );
}
function SizeGuide({ unit, market }: { unit: Unit; market: string }) {
  const [code, select] = useState(market);
  const m = markets.find((m) => m.id === code) ?? markets[0];
  const byWidth = [...m.sizes].sort(
    (a, b) => a.width - b.width || a.length - b.length,
  );
  return (
    <section id="mattress-size-chart" tabIndex={-1} className="mattressChart">
      <h2>Mattress size chart</h2>
      <select
        value={m.id}
        aria-label="Chart country"
        onChange={(e) => select(e.target.value)}
      >
        {markets.map((country) => (
          <option key={country.id} value={country.id}>
            {country.name}
          </option>
        ))}
      </select>
      <table aria-label={m.name + " mattress sizes"}>
        <caption>Mattress sizes from narrowest to widest</caption>
        <thead>
          <tr>
            <th>Size</th>
            <th aria-sort="ascending">Width</th>
            <th>Length</th>
          </tr>
        </thead>
        <tbody>
          {byWidth.map((size) => (
            <tr key={size.id}>
              <th scope="row">{size.name}</th>
              {[size.width, size.length].map((mm, i) => (
                <td key={i}>
                  {measure(mm, unit)}{" "}
                  <span>{measure(mm, unit === "in" ? "cm" : "in")}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>Sizes vary by brand. Check the product label for exact dimensions.</p>
      <a href={m.url} target="_blank" rel="noreferrer">
        {m.source}
        <ArrowUpRight />
      </a>
    </section>
  );
}
const invalid = "We couldn’t read this comparison. Showing US Queen and King.";
export default function BedComparison({
  start,
  children,
}: {
  start: Beds | null;
  children: React.ReactNode;
}) {
  const ready = useReady();
  const [s, set] = useState(start ?? initialBeds);
  const [notice, say] = useState(start ? "" : invalid);
  const [manual, copy] = useState("");
  useEffect(() => {
    const restore = () => {
      const state = readBeds(linkParams(location.search));
      set(state ?? initialBeds);
      say(state ? "" : invalid);
      copy("");
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function update(patch: Partial<Beds>, reset = false, replace = false) {
    const next = { ...s, ...patch };
    const size = roomSize(next.room);
    if (next.mat && next.room.wall !== s.room.wall)
      next.mat = turnRect(
        next.mat,
        roomSize(s.room),
        next.room.wall === "depth",
      );
    const mat = next.mat;
    const lost =
      mat &&
      (mat.x + mat.w > size.width + 1e-7 || mat.y + mat.d > size.depth + 1e-7);
    if (reset || lost) delete next.mat;
    set(next);
    copy("");
    say(
      lost && !reset ? "Room changed. Choose a new rug for this layout." : "",
    );
    const url = bedPath + (reset ? "" : "?" + bedQuery(next));
    if (url !== location.pathname + location.search)
      if (replace) history.replaceState(null, "", url);
      else history.pushState(null, "", url);
  }
  async function share() {
    const url = location.origin + bedPath + "?" + bedQuery(s);
    say("");
    copy("");
    if (navigator.share) {
      try {
        await navigator.share({ title: "Bed size comparison", url });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      say("Comparison link copied.");
    } catch {
      copy(url);
    }
  }
  const { a, b, unit, view, sleepers, height } = s;
  const changeRoom = (patch: Partial<Bedroom>, replace = false) =>
    update({ room: adjustRoom(s.room, patch) }, false, replace);
  const d = bedDifference(s);
  const label = (bed: Bed, letter: string) =>
    bed.market === "custom"
      ? letter
      : bed.market.toUpperCase() + " " + bed.name;
  const signed = (n: number, zero = "Same") =>
    n === 0 ? zero : (n > 0 ? "+" : "−") + measure(Math.abs(n), unit);
  const percent =
    d.area === 0
      ? "Same"
      : (d.area > 0 ? "+" : "−") +
        (Math.abs(d.area) < 0.05
          ? "<0.1"
          : Number(Math.abs(d.area).toFixed(1))) +
        "%";
  const area = (bed: Bed) =>
    (
      (bed.width * bed.length) /
      (unit === "in" ? (12 * units.in) ** 2 : 1e6)
    ).toFixed(2) + (unit === "in" ? " ft²" : " m²");
  return (
    <>
      <header>
        <div className="wrap flex justify-between items-center">
          <Link href="/" prefetch={false}>
            <strong>
              <i />
              CompareBy<span>Size</span>
            </strong>
          </Link>
          <nav className="bedNav" aria-label="Comparison tools">
            <Link href="/" prefetch={false}>
              TVs
            </Link>
            <a href={deskPath}>Dual monitors</a>
            <span aria-current="page">
              <BedDouble />
              Beds
            </span>
          </nav>
          <button
            className="primary"
            disabled={!ready}
            aria-label="Share comparison"
            onClick={share}
          >
            <Share2 />
            Share<span> comparison</span>
          </button>
        </div>
      </header>
      <main className="wrap bedApp" aria-busy={!ready}>
        {notice && <p role="status">{notice}</p>}
        {manual && (
          <label>
            Copy comparison link
            <input readOnly value={manual} onFocus={(e) => e.target.select()} />
          </label>
        )}
        <div className="bedRow title">
          <h1>Bed size comparison</h1>
          <button disabled={!ready} onClick={() => update(initialBeds, true)}>
            <RotateCcw /> Reset
          </button>
        </div>
        <div className="bedAnswer">
          <p>
            {d.perPerson === 0 ? (
              "Both mattresses have the same width."
            ) : (
              <>
                {sleepers === 2 && "For two sleepers, "}
                {label(b, "B")} offers{" "}
                <b>
                  {measure(Math.abs(d.perPerson), unit)}{" "}
                  {d.perPerson > 0 ? "more" : "less"} width
                </b>{" "}
                {sleepers === 2 && "each "}than {label(a, "A")}.
              </>
            )}
          </p>
          <a href="#mattress-size-chart">
            Size chart <ArrowDown aria-hidden="true" />
          </a>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a
            className="w-fit"
            href={rugPath + "?" + bedQuery({ ...s, view: "room" })}
          >
            Compare rugs for this bedroom <ArrowUpRight />
          </a>
          <a
            className="w-fit"
            href={finderPath + "?" + finderQuery(fromComparison(s))}
          >
            Find beds that fit this room <ArrowUpRight />
          </a>
        </div>
        <noscript>
          Enable JavaScript to change sizes and share this comparison.
        </noscript>
        <fieldset className="bedGrid min-w-0" disabled={!ready}>
          <section className="bedControls">
            <div className="bedRow">
              <h2>Mattresses</h2>
              <button
                className="bedSwap"
                onClick={() => update({ a: b, b: a })}
                aria-label="Swap mattresses"
              >
                <ArrowLeftRight />
              </button>

              <div className="bedSwitch">
                {(["in", "cm", "mm"] as const).map((u) => (
                  <button
                    key={u}
                    aria-pressed={u === unit}
                    onClick={() => update({ unit: u })}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <div className="bedSelectors">
              <Selector
                label="A"
                bed={a}
                unit={unit}
                change={(a) => update({ a })}
              />
              <Selector
                label="B"
                bed={b}
                unit={unit}
                change={(b) => update({ b })}
              />
            </div>
          </section>
          <section className="bedPreview">
            <div className="bedRow">
              <h2>{view === "room" ? "Bedroom" : "Top view"}</h2>
              <div className="bedSwitch">
                <button
                  aria-pressed={view === "side"}
                  onClick={() => update({ view: "side" })}
                >
                  <Columns2 />
                  Side by side
                </button>
                <button
                  aria-pressed={view === "overlay"}
                  onClick={() => update({ view: "overlay" })}
                >
                  <Layers />
                  Overlay
                </button>
                <button
                  aria-pressed={view === "room"}
                  onClick={() => update({ view: "room" })}
                >
                  <Box />
                  3D room
                </button>
              </div>
            </div>
            {view === "room" ? (
              <RoomPreview s={s} change={changeRoom} />
            ) : (
              <>
                <div className="bedCanvas">
                  <div className="bedLegend">
                    {[a, b].map((bed, i) => (
                      <div className={"bedName bed" + (i ? "B" : "A")} key={i}>
                        <span>{i ? "B" : "A"}</span>
                        {bed.name}
                        {bed.market !== "custom" &&
                          " · " + bed.market.toUpperCase()}
                      </div>
                    ))}
                  </div>
                  <Drawing s={s} />
                </div>
                <div className="bedDelta" aria-live="polite">
                  <h3>B compared with A</h3>
                  <div>
                    {[
                      ["Width", signed(d.width)],
                      ["Length", signed(d.length)],
                      ["Area", percent],
                      ["Per sleeper", signed(d.perPerson)],
                    ].map(([label, value]) => (
                      <div key={label}>
                        {label}
                        <strong>{value}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
          {view === "room" ? (
            <RoomSettings s={s} change={changeRoom} />
          ) : (
            <section className="bedPeople">
              <h2>
                <UsersRound />
                Sleepers
              </h2>
              <div className="bedRow">
                <span>Adults</span>
                <div className="bedSwitch">
                  {([1, 2] as const).map((n) => (
                    <button
                      key={n}
                      aria-label={n === 1 ? "One adult" : "Two adults"}
                      aria-pressed={sleepers === n}
                      onClick={() => update({ sleepers: n })}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <button
                  aria-pressed={s.pet}
                  className="bedPet"
                  onClick={() => update({ pet: !s.pet, view: "side" })}
                >
                  <PawPrint />
                  Pet
                </button>
              </div>
              <div className="bedRow">
                <span>Adult height</span>
                <select
                  aria-label="Adult height"
                  value={height}
                  onChange={(e) => update({ height: +e.target.value })}
                >
                  {Array.from({ length: 13 }, (_, i) => 1500 + i * 50).map(
                    (h) => (
                      <option key={h} value={h}>
                        {measure(h, unit)}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <p>
                {view === "side"
                  ? "Figures show approximate size. Width is split equally between adults, excluding the pet."
                  : "Head ends are centered. Switch to Side by side to see sleepers."}
              </p>
            </section>
          )}
        </fieldset>
        <div className="bedShortcuts">
          {shortcuts.map(([name, left, right]) => (
            <button
              key={name}
              disabled={!ready}
              onClick={() => update({ a: findBed(left)!, b: findBed(right)! })}
            >
              {name}
            </button>
          ))}
        </div>
        <fieldset className="bedDetails min-w-0" disabled={!ready}>
          <section>
            <h2>How much room do you get?</h2>
            <p>
              {d.perPerson === 0
                ? "Both beds give each adult the same width."
                : "On B, each adult gets " +
                  measure(Math.abs(d.perPerson), unit) +
                  (d.perPerson > 0 ? " more" : " less") +
                  " width than on A."}{" "}
              {d.length === 0
                ? "Both beds are the same length."
                : "B is " +
                  measure(Math.abs(d.length), unit) +
                  (d.length > 0 ? " longer." : " shorter.")}
            </p>
            <table aria-label="Mattress measurements">
              <thead>
                <tr>
                  <th>Measurement</th>
                  <th>A</th>
                  <th>B</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Width", measure(a.width, unit), measure(b.width, unit)],
                  ["Length", measure(a.length, unit), measure(b.length, unit)],
                  ["Surface area", area(a), area(b)],
                  [
                    "Width each",
                    measure(a.width / sleepers, unit),
                    measure(b.width / sleepers, unit),
                  ],
                  [
                    "Length left",
                    signed(a.length - height, "0 " + unit),
                    signed(b.length - height, "0 " + unit),
                  ],
                ].map(([name, x, y]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td>{x}</td>
                    <td>{y}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Length left is mattress length minus adult height. A negative
              number means your feet would extend past the end when lying
              straight.
            </p>
            <p>
              Measurements cover the sleep surface only. Allow extra room for
              the frame and headboard. Choose Custom size in either country menu
              to enter your own dimensions.
            </p>
          </section>
          <SizeGuide key={a.market} market={a.market} unit={unit} />
        </fieldset>
        {children}
        <nav className="bedFooter" aria-label="More comparisons">
          <Link href="/" prefetch={false}>
            TV size comparison
          </Link>
          <a href={deskPath}>Dual monitors</a>
        </nav>
        <a
          className="inline-flex min-h-11 items-center text-blue-700 underline"
          href={
            heightPath + "?object=bed&bed=" + bedKey(a) + "&people=" + height
          }
        >
          Compare your height with the {a.name} mattress length
        </a>
      </main>
    </>
  );
}
