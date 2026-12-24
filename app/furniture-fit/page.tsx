import { movingPath, origin } from "../catalog";
import { readMove } from "../moving-model";
import type { Query } from "../search";
import Planner from "./planner";
import "./moving.css";

type Props = { searchParams: Promise<Query> };
export async function generateMetadata({ searchParams }: Props) {
  const title =
    "Furniture Fit Calculator for Doors, Stairs & Elevators | CompareBySize";
  const description =
    "Check a furniture move in 3D through doors, around corners, up stairs and into elevators. Test stair landings, thresholds, carrying angles and space for movers.";
  const url = origin + movingPath;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: !Object.keys(await searchParams).length, follow: true },
    openGraph: { title, description, url, siteName: "CompareBySize" },
  };
}
export default async function MovingPage({ searchParams }: Props) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams))
    for (const val of Array.isArray(v) ? v : [v])
      if (val !== undefined) q.append(k, val);
  return <Planner start={readMove(q)} />;
}
