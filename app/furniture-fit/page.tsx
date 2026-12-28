import { toolSearch } from "../tool-search";
import { movingPath } from "../catalog";
import { readMove } from "../moving-model";
import { linkParams, type Query } from "../link-params";
import Planner from "./planner";
import "./moving.css";

type Props = { searchParams: Promise<Query> };
const search = toolSearch(
  movingPath,
  "Furniture Fit Calculator for Doors, Stairs & Elevators",
  "Check a furniture move in 3D through doors, around corners, up stairs and into elevators. Test stair landings, thresholds, carrying angles and space for movers.",
);
export const generateMetadata = search.metadata;
export default async function MovingPage({ searchParams }: Props) {
  const query = await searchParams;
  const q = linkParams(query);
  return (
    <>
      <search.Schema query={query} />
      <Planner start={readMove(q)} />
    </>
  );
}
