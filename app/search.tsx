import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import Comparison from "./comparison";
import { PageSchema } from "./page-schema";
import { parse, placement, screen, units, difference, encode } from "./model";
import {
  cm,
  defaults,
  describe,
  guides,
  inches,
  matching,
  origin,
  path,
  title,
  type Guide,
} from "./catalog";

export type Query = Record<string, string | string[] | undefined>;
function resolve(query: Query, guide?: Guide) {
  const base = defaults(guide);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined)
      for (const v of Array.isArray(value) ? value : [value])
        params.append(key, v);
  }
  const custom = params.size > 0;
  const state = parse(params.toString(), base);
  const canonical =
    custom && state && params.has("sizes") ? matching(state.sizes) : guide;
  return { base, state, custom, canonical };
}
export function seo(query: Query, guide?: Guide): Metadata {
  const { canonical, custom, state } = resolve(query, guide);
  const shared = custom && state;
  const ref = shared && screen(shared.sizes[shared.base]);
  const url = origin + path(canonical);
  const name =
    (shared ? shared.sizes.join(" vs ") + " inch TV" : title(canonical)) +
    " | CompareBySize";
  const description =
    shared && ref
      ? "Screen area compared with the " +
        ref.d +
        "-inch TV. " +
        shared.sizes
          .filter((d) => d !== ref.d)
          .map((d) => {
            const p = difference(screen(d), ref).p;
            return (
              "The " +
              d +
              "-inch TV has " +
              Math.abs(p).toFixed(1) +
              "% " +
              (p > 0 ? "more" : "less") +
              " screen area."
            );
          })
          .join(" ")
      : describe(canonical);
  const card = shared
    ? origin +
      "/cards/shared?" +
      new URLSearchParams({
        sizes: shared.sizes.join(","),
        base: String(shared.base),
      })
    : origin + "/cards/" + (canonical?.pair ?? "tv") + ".png";
  return {
    title: name,
    description,
    alternates: { canonical: url },
    robots: { index: !custom, follow: true },
    openGraph: {
      title: name,
      description,
      url: shared ? origin + path(guide) + "?" + encode(shared) : url,
      siteName: "CompareBySize",
      type: "website",
      images: [{ url: card, width: 1200, height: 630, alt: name }],
    },
    twitter: {
      card: "summary_large_image",
      title: name,
      description,
      images: [card],
    },
  };
}
export function SearchPage({ query, guide }: { query: Query; guide?: Guide }) {
  const { base, state, custom } = resolve(query, guide);
  return (
    <>
      {!custom && (
        <PageSchema
          url={origin + path(guide)}
          name={title(guide)}
          description={describe(guide)}
        />
      )}
      <Comparison
        defaults={base}
        start={state}
        preset={!!guide}
        lab={process.env.CBS_LOCAL_LAB === "1"}
      />
      <div className="wrap reading">
        {guide ? (
          <GuideText guide={guide} />
        ) : (
          <article>
            <h2>TV size chart in inches and centimeters</h2>
            <p>
              A TV’s advertised size measures the diagonal. Use the width and
              height below to estimate how much wall space the picture covers.
              For a tight fit, check the model’s outer dimensions including the
              frame and stand.
            </p>
            <table className="sizeChart">
              <caption>Approximate dimensions of 16:9 screens</caption>
              <thead>
                <tr>
                  <th scope="col">Diagonal</th>
                  <th scope="col">Width</th>
                  <th scope="col">Height</th>
                </tr>
              </thead>
              <tbody>
                {[32, 43, 50, 55, 65, 75, 85, 98].map((size) => {
                  const { w, h } = screen(size);
                  return (
                    <tr key={size}>
                      <th scope="row">{size}″ TV</th>
                      {[w, h].map((mm) => (
                        <td key={mm}>
                          {inches(mm)} <span>{cm(mm)}</span>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <h2>Which TV size should I choose?</h2>
            <p>
              Start with the TV you know. Measure its visible diagonal from
              corner to corner, then set that size as your baseline. Switch to
              Side by side to compare screen proportions, or use Overlay to see
              how far the new edges will reach.
            </p>
            <h3>Why does a ten-inch upgrade look different at each size?</h3>
            <p>
              For 16:9 screens, ten extra diagonal inches always add the same
              width. The relative change depends on where you start. Going from
              55 to 65 inches adds more screen area as a percentage than going
              from 75 to 85 inches.
            </p>
            <h3>How do I check my room?</h3>
            <p>
              Measure the clear wall width between obstacles and the distance
              from your eyes to the screen. Enter both in the room planner. A
              wider viewing angle means the picture spans more of your view from
              that seat.
            </p>
          </article>
        )}
        <nav aria-label="Related comparisons">
          <h2>More TV comparisons</h2>
          <div>
            {guides
              .filter((g) => g !== guide)
              .map((g) => (
                <Link key={g.pair} prefetch={false} href={path(g)}>
                  <span>
                    {g.sizes.join("″ vs ")}″ TV<small>{g.topic}</small>
                  </span>
                  <ArrowUpRight />
                </Link>
              ))}
            {guide && (
              <Link prefetch={false} href="/">
                <span>
                  All TV sizes<small>Compare up to four screens</small>
                </span>
                <ArrowUpRight />
              </Link>
            )}
          </div>
        </nav>
      </div>
      <footer>
        <div className="wrap">
          <div>
            <strong>
              CompareBy<span>Size</span>
            </strong>
            Compare anything by size.
          </div>
          <details>
            <summary>Privacy &amp; storage</summary>
            <p>
              Shared links contain the sizes, layout, units and room
              measurements shown in the address bar. Anyone with the link can
              read them. The site receives these settings when you open the
              link.
            </p>
            <p>
              Photos and marked corners stay in this tab’s memory. Remove the
              photo or reload to clear it. Saved images include the room. Check
              them before sharing. Wall AR uses your camera only when you start
              a preview. We never upload or save the video or wall positions.
            </p>
            <p>
              Saved comparisons live in this browser. Exported files contain
              names and settings. Only share them with people you trust. Import
              reads the file on your device. Share links exclude names. A QR
              code contains one comparison and can include its saved name.
              Anyone who scans the code can read it. Photos and display
              calibration are never part of a comparison backup. Advertising and
              analytics are off.
            </p>
          </details>
        </div>
      </footer>
    </>
  );
}
function GuideText({ guide }: { guide: Guide }) {
  const [a, b] = guide.sizes.map((d) => screen(d));
  const room = defaults(guide);
  const delta = difference(b, a);
  const is55 = guide.pair === "55-vs-65";
  const length = (mm: number) =>
    is55 ? (
      <>
        {inches(mm)} <span>{cm(mm)}</span>
      </>
    ) : (
      cm(mm)
    );
  const atEightFeet = (tv: ReturnType<typeof screen>) =>
    placement(tv, { ...room, distance: 8 * 12 * units.in }).angle.toFixed(1) +
    "°";
  const rows = [
    ["Width", length(a.w), length(b.w)],
    ["Height", length(a.h), length(b.h)],
    [
      "Screen area",
      ...[a, b].map(
        (t) =>
          Math.round(t.area / units.in ** 2).toLocaleString("en-US") + " in²",
      ),
    ],
    ...(is55 ? [["View at 8 ft", atEightFeet(a), atEightFeet(b)]] : []),
    [
      "View at 2.8 m",
      ...[a, b].map((t) => placement(t, room).angle.toFixed(1) + "°"),
    ],
    ["Space per side", ...[a, b].map((t) => cm(placement(t, room).side))],
  ] as const;
  return (
    <article>
      <h2>{guide.question}</h2>
      {is55 ? (
        <p>
          The 10-inch difference is measured diagonally. At the same 16:9 aspect
          ratio, that gives the 65-inch TV {delta.p.toFixed(1)}% more screen
          area.
        </p>
      ) : (
        <>
          <p>{describe(guide)}</p>
          <h3>How much wider and taller is the {b.d}-inch TV?</h3>
        </>
      )}
      <p>
        Compared with a {a.d}-inch screen, the {b.d}-inch screen is{" "}
        {inches(delta.w)} ({cm(delta.w)}) wider and {inches(delta.h)} (
        {cm(delta.h)}) taller. These measurements exclude the frame and stand.
      </p>
      <table className={is55 ? "sizeChart" : undefined}>
        <caption>16:9 screens centered on a {room.wall / 10} cm wall</caption>
        <thead>
          <tr>
            <th scope="col">Measurement</th>
            <th scope="col">{a.d}″ TV</th>
            <th scope="col">{b.d}″ TV</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, x, y]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{x}</td>
              <td>{y}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {is55 ? (
        <>
          <h3>How much extra wall space do I need on each side?</h3>
          <p>
            Keep the center of your 55-inch screen fixed. Mark{" "}
            {inches(delta.w / 2)} ({cm(delta.w / 2)}) beyond each side and{" "}
            {inches(delta.h / 2)} ({cm(delta.h / 2)}) above and below the
            picture. Those marks outline a 65-inch screen.
          </p>
          <h3>What changes from an 8-foot sofa distance?</h3>
          <p>
            At 8 ft, the 55-inch screen spans {atEightFeet(a)} of your
            horizontal view. The 65-inch screen spans {atEightFeet(b)} from the
            same seat. To see the difference from your own seat, enter the
            distance from your eyes to the screen in the room planner and switch
            to the 3D room.
          </p>
          <h3>Can I keep the same shelf and soundbar?</h3>
          <p>
            On a 150 cm shelf, the 65-inch screen leaves{" "}
            {cm(placement(b, room).side)} at each end when centered. Check the
            spacing of the feet separately. If the bottom edge must clear a
            soundbar, select Bottom in the overlay to see how much higher the
            top edge moves.
          </p>
        </>
      ) : guide.pair === "65-vs-75" ? (
        <>
          <h3>What if I move the sofa back?</h3>
          <p>
            Moving from 2.8 m to about{" "}
            {((room.distance * b.w) / a.w / 1000).toFixed(2)} m gives the
            75-inch screen the same horizontal viewing angle as the 65-inch
            screen had before. The larger picture fills more of your view only
            if you sit closer than that distance.
          </p>
        </>
      ) : (
        <>
          <h3>What happens if the available width is only 180 cm?</h3>
          <p>
            The 85-inch screen extends {cm(b.w - 1800)} beyond that opening in
            total. The 75-inch screen leaves {cm((1800 - a.w) / 2)} on each
            side. Check the manufacturer’s full cabinet dimensions and
            ventilation requirements before choosing a model.
          </p>
        </>
      )}
    </article>
  );
}
