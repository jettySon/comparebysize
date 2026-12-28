import Link from "next/link";
import { ppiPath } from "../catalog";
import { defaultDesk, readDesk } from "../desk-model";
import { linkParams, type Query } from "../link-params";
import { toolSearch } from "../tool-search";
import Calculator from "./calculator";
import "../dual-monitor-desk-calculator/desk.css";

const search = toolSearch(
  ppiPath,
  "Monitor PPI Calculator & Display Scaling Comparison",
  "Compare 1080p, 1440p and 4K monitors by pixel density, pixel pitch and usable resolution. Match icon sizes across two screens at different OS scales.",
);
export const generateMetadata = search.metadata;
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams;
  const params = linkParams(query);
  const example = {
    ...defaultDesk,
    right: { ...defaultDesk.right, native: 3840, scale: 150 },
  };
  const start = params.size ? readDesk(params) : example;
  return (
    <>
      <search.Schema query={query} />
      <main className="wrap ppiTool deskApp">
        <Link href="/">CompareBySize</Link>
        <h1>Monitor PPI calculator</h1>
        {!start && (
          <p role="alert">Invalid settings. Showing the 27-inch example.</p>
        )}
        <Calculator start={start ?? example} />
        <h2>How do you calculate pixels per inch?</h2>
        <p>
          Square the horizontal and vertical pixel counts, add them and take the
          square root. Divide by the screen diagonal in inches. Pixel pitch is
          25.4 mm divided by PPI.
        </p>
        <h2>27-inch 1440p vs 4K at 150% scaling</h2>
        <p>
          A 3840 × 2160 screen at 150% gives the same 2560 × 1440 logical
          workspace as a QHD screen at 100%. At the same diagonal, the 4K panel
          uses more pixels to draw an icon of the same physical size. Try
          changing the right diagonal to 32 inches to see how the recommended
          scale changes.
        </p>
      </main>
    </>
  );
}
