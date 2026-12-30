import Link from "next/link";
import { initial, encode } from "./model";
import { standard } from "./studio-model";
import {
  rugPaths,
  tirePath,
  finderPath,
  heightPath,
  bedPath,
  deskPath,
  livingPath,
  movingPath,
  ppiPath,
} from "./catalog";
import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = {
  title: "TV Size Comparison | CompareBySize",
  description:
    "Compare TV dimensions and screen area side by side or in an overlay.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <nav aria-label="Size calculators" className="toolLinks wrap">
          <h2>Size calculators &amp; room planners</h2>
          <div>
            <Link prefetch={false} href="/">
              Compare TV dimensions
            </Link>
            <Link prefetch={false} href="/#wall-planner">
              TV wall fit &amp; viewing distance
            </Link>
            <Link prefetch={false} href="/#photo">
              Preview a TV in a photo
            </Link>
            <a
              href={
                "/?" +
                encode({
                  ...initial,
                  studio: standard(initial.sizes[0], initial.distance),
                })
              }
            >
              3D TV viewing simulator
            </a>
            <a href={rugPaths[0]}>Rug size calculator for beds &amp; sofas</a>
            <a href={rugPaths[1]}>Rug sizes for a queen bed</a>
            <a href={rugPaths[2]}>Rug sizes for a king bed</a>
            <a href={rugPaths[3]}>Living room rug sizes</a>
            <a href={tirePath}>
              Tire size comparison &amp; speedometer calculator
            </a>
            <a href={heightPath}>Height comparison simulator</a>
            <a href={ppiPath}>Monitor PPI &amp; display scaling</a>
            <a href={deskPath}>Dual monitor desk layout</a>
            <a href={deskPath + "?view=seated"}>3D desk preview</a>
            <a href={finderPath}>Find a bed for your room</a>
            <a href={bedPath}>Mattress dimensions chart</a>
            <a href={bedPath + "?view=room"}>3D bedroom layout</a>
            <a href={livingPath}>Sofa &amp; TV placement</a>
            <a href={movingPath}>Furniture doorway clearance</a>
            <a href={movingPath + "?stage=stairs"}>Staircase furniture fit</a>
          </div>
        </nav>
      </body>
    </html>
  );
}
