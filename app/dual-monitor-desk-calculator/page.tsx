import { deskPath, origin } from "../catalog";
import { readDesk } from "../desk-model";
import type { Query } from "../search";
import Planner from "./planner";
import "./desk.css";

type Props = { searchParams: Promise<Query> };
const title = "Dual Monitor Desk Calculator | CompareBySize";
const description =
  "See how much desk space two monitors need. Adjust screen sizes, angles, bezels and stands, then check width and depth in front and top views.";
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
