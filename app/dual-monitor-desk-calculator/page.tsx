import { deskPath, origin } from "../catalog";
import { readDesk } from "../desk-model";
import type { Query } from "../search";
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
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of Array.isArray(value) ? value : [value])
      if (v !== undefined) params.append(key, v);
  }
  return <Planner start={readDesk(params)} />;
}
