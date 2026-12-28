import { toolSearch } from "../tool-search";
import { livingPath } from "../catalog";
import { readLiving } from "../living-model";
import { linkParams, type Query } from "../link-params";
import Planner from "./planner";
import "./living.css";

type Props = { searchParams: Promise<Query> };
const search = toolSearch(
  livingPath,
  "3D Living Room Planner & Sofa Size Comparison",
  "Arrange a sofa, coffee table and TV to scale. Try sectionals and recliners, check door clearance and see your TV from the sofa.",
);
export const generateMetadata = search.metadata;
export default async function LivingPage({ searchParams }: Props) {
  const query = await searchParams;
  const q = linkParams(query);
  const adjusted =
    !q.has("couch") &&
    ((q.has("distance") &&
      (+q.get("distance")! < 1000 || +q.get("distance")! > 9200)) ||
      Number(q.get("height")) > 4000);
  return (
    <>
      <search.Schema query={query} />
      <Planner start={readLiving(q)} adjusted={adjusted} />
    </>
  );
}
