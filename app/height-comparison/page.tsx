import { heightPath } from "../catalog";
import { toolSearch } from "../tool-search";
import { readHeight } from "../height-model";
import { linkParams, type Query } from "../link-params";
import Simulator from "./simulator";
import "./height.css";

const search = toolSearch(
  heightPath,
  "Height Comparison Tool – People, TVs, Beds & Sofas",
  "Compare heights side by side in cm or feet and inches. See the height difference between two people or up to ten, then add a TV, mattress, sofa or door to scale.",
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
      <Simulator start={readHeight(linkParams(query))} />
    </>
  );
}
