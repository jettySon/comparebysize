const columns =
  "week,device,impressions,clicks,sessions,engaged,marking,previewed,shared";
type Count = number | null;
function percent(part: Count, base: Count) {
  return part === null || !base ? "—" : ((part / base) * 100).toFixed(1) + "%";
}

// Search Console clicks and measurable on-site sessions have different
// populations. Don't join or divide one by the other.
export function weeklyReport(csv: string) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (header !== columns)
    throw Error("Use the header in docs/weekly.example.csv");
  const rows = new Map<string, Count[]>();
  for (const [i, line] of lines.entries()) {
    const [week, device, ...raw] = line.split(",").map((s) => s.trim());
    const key = week + " " + device;
    const invalid = () =>
      new Error(
        "Invalid week, device, duplicate or inconsistent counts on line " +
          (i + 2),
      );
    if (
      !/^[1-4]$/.test(week) ||
      !["mobile", "desktop"].includes(device) ||
      raw.length !== 7 ||
      rows.has(key)
    )
      throw invalid();
    const counts = raw.map((s) => {
      if (!s) return null;
      if (!/^\d+$/.test(s) || !Number.isSafeInteger(+s)) throw invalid();
      return +s;
    });
    for (const group of [counts.slice(0, 2), counts.slice(2)]) {
      let previous = Infinity;
      for (const count of group)
        if (count !== null) {
          if (count > previous) throw invalid();
          previous = count;
        }
    }
    rows.set(key, counts);
  }
  const table = [];
  for (let week = 1; week <= 4; week++)
    for (const device of ["mobile", "desktop"]) {
      const key = week + " " + device;
      const n = rows.get(key) ?? Array<Count>(7).fill(null);
      const [
        impressions,
        clicks,
        sessions,
        engaged,
        marking,
        previewed,
        shared,
      ] = n;
      table.push({
        week,
        device,
        impressions: impressions ?? "—",
        clicks: clicks ?? "—",
        CTR: percent(clicks, impressions),
        sessions: sessions ?? "—",
        engaged: engaged ?? "—",
        engagement: percent(engaged, sessions),
        marking: marking ?? "—",
        previewed: previewed ?? "—",
        completion: percent(previewed, marking),
        shared: shared ?? "—",
        shareRate: percent(shared, previewed),
      });
    }
  return table;
}
