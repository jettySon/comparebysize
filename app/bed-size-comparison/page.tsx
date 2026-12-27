import { bedPath, origin } from "../catalog";
import { bedDifference, findBed, initialBeds, readBeds } from "../bed-model";
import { footprint } from "../bedroom-model";
import { PageSchema } from "../page-schema";
import { dimensions, measure } from "./drawing";
import type { Query } from "../search";
import BedComparison from "./comparison";
import "./bed.css";

type Props = { searchParams: Promise<Query> };
const name = "Bed Size Comparison Chart in Inches and cm";
const title = name + " | CompareBySize";
const description =
  "Compare mattress sizes from Twin to California King. See how much space each sleeper gets on a Queen vs King and check the fit in a 3D bedroom.";
const url = origin + bedPath;
export async function generateMetadata({ searchParams }: Props) {
  const index = Object.keys(await searchParams).length === 0;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index, follow: true },
    openGraph: { title, description, url, siteName: "CompareBySize" },
  };
}

export default async function BedPage({ searchParams }: Props) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of Array.isArray(value) ? value : [value])
      if (v !== undefined) params.append(key, v);
  }
  return (
    <>
      {!params.size && (
        <PageSchema url={url} name={name} description={description} />
      )}
      <BedComparison start={readBeds(params)}>
        <USGuide />
      </BedComparison>
    </>
  );
}

function USGuide() {
  const { a: queen, b: king, room } = initialBeds;
  const full = findBed("us-full")!;
  const california = findBed("us-cal-king")!;
  const upgrade = bedDifference({ ...initialBeds, a: full, b: queen });
  const trade = bedDifference({ ...initialBeds, a: king, b: california });
  const inch = (mm: number) => measure(mm, "in");
  return (
    <article className="bedGuide">
      <h2>Which US mattress size fits your room?</h2>
      <h3>Full vs Queen</h3>
      <p>
        A Full measures {dimensions(full, "in")}. A Queen gives you{" "}
        {inch(upgrade.length)} more length and {inch(upgrade.width)} more width.
        For two adults sharing equally, that adds {inch(upgrade.perPerson)}{" "}
        each.
      </p>
      <h3>Queen vs King in a 10-foot-wide bedroom</h3>
      <p>
        A Queen ({dimensions(queen, "in")}) and a King ({dimensions(king, "in")}
        ) are the same length. Center the mattress on the 10-foot wall and you
        get {inch(footprint(room, queen).left)} on each side of a Queen or{" "}
        {inch(footprint(room, king).left)} beside a King. These gaps exclude the
        frame and nightstands. Add them in 3D room to check the space left to
        walk.
      </p>
      <h3>Is a California King bigger than a King?</h3>
      <p>
        A California King ({dimensions(california, "in")}) is{" "}
        {inch(trade.length)} longer but {inch(-trade.width)} narrower. Choose it
        for extra foot room. A standard King gives each of two sleepers{" "}
        {inch(-trade.perPerson)} more width.
      </p>
    </article>
  );
}
