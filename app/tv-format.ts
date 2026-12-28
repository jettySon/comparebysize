// Use a magnitude for prose, with direction supplied by the caller.
export function magnitude(value: number) {
  const n = Math.abs(value);
  return n > 0 && n < 0.05 ? "<0.1" : n.toFixed(1);
}

export function areaChange(percent: number) {
  if (Math.abs(percent) < 0.05 && percent !== 0)
    return magnitude(percent) + "% " + (percent > 0 ? "more" : "less");
  return (percent > 0 ? "+" : "") + percent.toFixed(1) + "%";
}
