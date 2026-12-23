import { bedPath, origin } from "../catalog";
import { readBeds } from "../bed-model";
import type { Query } from "../search";
import BedComparison from "./comparison";
import "./bed.css";

type Props = { searchParams: Promise<Query> };
const title = "Bed Size Comparison & Mattress Size Chart | CompareBySize";
const description =
  "Compare mattress sizes across six countries. See Queen vs King to scale, check width per sleeper and compare your own dimensions in inches or centimeters.";
const url = origin + bedPath;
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

export default async function BedPage({ searchParams }: Props) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of Array.isArray(value) ? value : [value])
      if (v !== undefined) params.append(key, v);
  }
  return <BedComparison start={readBeds(params)} />;
}
