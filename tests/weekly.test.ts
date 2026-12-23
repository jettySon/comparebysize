import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { weeklyReport } from "../scripts/weekly";
const template = readFileSync("docs/weekly.example.csv", "utf8");
const header = template.split("\n")[0] + "\n";
test("four weekly cohorts keep missing values separate from zero", () => {
  const report = weeklyReport(
    header + "1,mobile,200,10,40,12,10,7,1\n1,desktop,0,0,5,0,0,0,0",
  );
  assert.equal(report.length, 8);
  assert.equal(report[0].CTR, "5.0%");
  assert.equal(report[0].engagement, "30.0%");
  assert.equal(report[0].completion, "70.0%");
  assert.equal(report[0].shareRate, "14.3%");
  assert.equal(report[1].CTR, "—");
  assert.equal(report[1].engagement, "0.0%");
  assert.equal(report[2].sessions, "—");
  assert.equal(weeklyReport(template)[7].clicks, "—");
});
test("reject repeated, out-of-order counts, identifier fields and malformed rows", () => {
  for (const line of [
    "1,mobile,4,5,,,,,",
    "1,desktop,,,3,2,,3,0",
    "5,mobile,,,,,,,",
    "1,mobile,0,0,0,0,0,0,0,url",
    "1,mobile,,,,,,,\n1,mobile,,,,,,,",
  ])
    assert.throws(() => weeklyReport(header + line));
});
