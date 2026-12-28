import { toolSearch } from "../tool-search";
import { deskPath } from "../catalog";
import { readDesk } from "../desk-model";
import { linkParams, type Query } from "../link-params";
import Planner from "./planner";
import "./desk.css";

type Props = { searchParams: Promise<Query> };
const search = toolSearch(
  deskPath,
  "Dual Monitor Desk Calculator",
  "Check if two monitors fit your desk. Compare width, depth and stand clearance, rotate a screen vertically or preview the layout in 3D, AR or a photo.",
);
export const generateMetadata = search.metadata;
export default async function DeskPage({ searchParams }: Props) {
  const query = await searchParams;
  const params = linkParams(query);
  return (
    <>
      <search.Schema query={query} />
      <Planner start={readDesk(params)} />
    </>
  );
}
