import { livingPath, origin } from "../catalog";
import { readLiving } from "../living-model";
import { linkParams, type Query } from "../link-params";
import Planner from "./planner";
import "./living.css";

type Props = { searchParams: Promise<Query> };
export async function generateMetadata({ searchParams }: Props) {
  const title = "3D Living Room Planner & Sofa Size Comparison | CompareBySize";
  const description =
    "Arrange a sofa, coffee table and TV to scale. Try sectionals and recliners, check door clearance and see your TV from the sofa.";
  const url = origin + livingPath;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: !Object.keys(await searchParams).length, follow: true },
    openGraph: { title, description, url, siteName: "CompareBySize" },
  };
}
export default async function LivingPage({ searchParams }: Props) {
  const q = linkParams(await searchParams);
  const adjusted =
    !q.has("couch") &&
    ((q.has("distance") &&
      (+q.get("distance")! < 1000 || +q.get("distance")! > 9200)) ||
      Number(q.get("height")) > 4000);
  return <Planner start={readLiving(q)} adjusted={adjusted} />;
}
