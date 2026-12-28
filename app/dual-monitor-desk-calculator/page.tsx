import { deskPath, origin } from "../catalog";
import { readDesk } from "../desk-model";
import { linkParams, type Query } from "../link-params";
import Planner from "./planner";
import "./desk.css";

type Props = { searchParams: Promise<Query> };
const title = "Dual Monitor Desk Calculator | CompareBySize";
const description =
  "Compare two monitors in a seated 3D view. Adjust sizes, angles and stands, then check desk width and depth from the front or above.";
const url = origin + deskPath;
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

export default async function DeskPage({ searchParams }: Props) {
  const params = linkParams(await searchParams);
  return <Planner start={readDesk(params)} />;
}
