import { readFileSync } from "node:fs";
import { weeklyReport } from "./weekly";
const report = weeklyReport(
  readFileSync(process.argv[2] ?? "docs/weekly.csv", "utf8"),
);
console.table(report);
console.log(
  "— = unavailable or no denominator. Compare each device across weeks. Search and on-site counts are separate.",
);
