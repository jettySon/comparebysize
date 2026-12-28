import { finderPath } from "../catalog";
import { readFinder } from "../bed-finder";
import { toolSearch } from "../tool-search";
import { linkParams, type Query } from "../link-params";
import FinderApp from "./finder";
import "../bed-size-comparison/bed.css";
import "./finder.css";

const search = toolSearch(
  finderPath,
  "What Size Bed Fits My Room? Bedroom Calculator",
  "Enter room dimensions, add furniture and set your walkway width. Compare mattress sizes, check door clearance and open a recommended layout in a 3D bedroom.",
);
export const generateMetadata = search.metadata;
export default async function FinderPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams;
  return (
    <>
      <search.Schema query={query} />
      <FinderApp start={readFinder(linkParams(query))} />
    </>
  );
}
