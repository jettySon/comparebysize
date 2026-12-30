import { tirePath } from "../catalog";
import { linkParams, type Query } from "../link-params";
import { readTires } from "../tire-model";
import { toolSearch } from "../tool-search";
import Calculator from "./calculator";
import "./tire.css";

const search = toolSearch(
  tirePath,
  "Tire Size Comparison & Wheel Calculator",
  "Compare two tire sizes side by side or overlay them. Calculate tire width, diameter, sidewall height, wheel offset, speedometer error and ride height change.",
);
export const generateMetadata = search.metadata;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams;
  return (
    <>
      <search.Schema query={query} />
      <Calculator start={readTires(linkParams(query))} />
    </>
  );
}
