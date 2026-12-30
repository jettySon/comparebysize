import { rugPaths } from "../catalog";
import { linkParams, type Query } from "../link-params";
import { readRugs } from "../rug-model";
import { toolSearch } from "../tool-search";
import Calculator from "./calculator";
import "./rug.css";

const pages = [
  [
    "Rug Size Calculator for Bedrooms & Living Rooms",
    "Find a rug that fits your room, bed or sofa. Compare two rugs to scale, check exposed edges and door swings, then open your layout in 3D.",
    "How much rug will you see?",
    "Measure the outside of the furniture, including the bed frame or sofa arms. A rug’s longer edge usually runs across the furniture. Two rugs with similar areas can leave very different amounts of floor showing. Compare the sides and the foot separately.",
  ],
  [
    "What Size Rug for a Queen Bed?",
    "Compare 6×9 and 8×10 rugs under a US queen bed. Adjust your bedroom, frame and rug placement to see the space on both sides and at the foot.",
    "6×9 vs 8×10 under a queen bed",
    "A US queen mattress is 60 inches wide. Center the 9-foot edge across it and you get 24 inches on each side. With a 10-foot edge you get 30 inches. An extra 4 inches of frame width takes 2 inches off each side. Slide the rug below your nightstands to put more of it at the foot.",
  ],
  [
    "What Size Rug for a King Bed?",
    "See 8×10 and 9×12 rugs under a king bed with two nightstands. Compare exposed rug, wall gaps and full-bed placement in your own bedroom.",
    "Does an 8×10 rug fit under a king?",
    "An 8×10 rug centered across a 76-inch US king mattress leaves 22 inches per side. Start it at the head wall and only 16 inches remain beyond the 80-inch mattress. A 9×12 gives 34 inches per side and 28 at the foot. Check where the outer edges of both nightstands fall before choosing full coverage.",
  ],
  [
    "Living Room Rug Size Calculator",
    "Compare rug sizes under a sofa or sectional. Include your coffee table, chaise and media console and preview front-edge or full-sofa placement in 3D.",
    "Front edge or whole sofa?",
    "For a sofa that is 90 inches wide, a 6×9 rug leaves 9 inches on each side. An 8×10 leaves 15 inches. Check that the coffee table still sits on the rug. With a sectional, look at the end of the chaise as well as the main seat. Actual leg positions vary by sofa.",
  ],
];
export function rugPage(index: number) {
  const [title, description, heading, copy] = pages[index];
  const search = toolSearch(rugPaths[index], title, description);
  async function Page({ searchParams }: { searchParams: Promise<Query> }) {
    const query = await searchParams;
    return (
      <>
        <search.Schema query={query} />
        <Calculator
          index={index}
          title={title}
          start={readRugs(linkParams(query), index)}
        />
        <article className="wrap rugGuide">
          <h2>{heading}</h2>
          <p>{copy}</p>
          <h2>How is the rug size chosen?</h2>
          <p>
            We check the listed sizes from smallest to largest, with the longer
            side across the furniture. The side target is a preference. A bed
            needs that much rug at the foot too. Partial placement aims for the
            lower two thirds and covers at least half of the bed, clear of
            nightstands. Full placement includes both nightstands. For a sofa,
            the front option puts at least 15 cm under the seat and covers the
            chaise tips and coffee table.
          </p>
          <p>
            We avoid desks, wardrobes, media consoles and inward door swings.
            Check real rug dimensions, door clearance above the pile and pad,
            drawer travel and furniture legs before ordering. Rugs do not change
            the walking routes in the room planners.
          </p>
          <nav aria-label="Rug guides">
            {pages.map(
              ([label], i) =>
                i !== index && (
                  <a key={i} href={rugPaths[i]}>
                    {label}
                  </a>
                ),
            )}
          </nav>
        </article>
      </>
    );
  }
  return { metadata: search.metadata, Page };
}
