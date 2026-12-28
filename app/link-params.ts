export type Query = Record<string, string | string[] | undefined>;

// Ignore only known campaign tags on incoming links. Keep duplicate settings
// for the model validators and never relax the saved-file or QR schema.
export function linkParams(query: Query | string) {
  const params = new URLSearchParams(typeof query === "string" ? query : "");
  if (typeof query !== "string") {
    for (const [key, value] of Object.entries(query)) {
      for (const v of Array.isArray(value) ? value : [value])
        if (v !== undefined) params.append(key, v);
    }
  }
  for (const key of [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "utm_id",
  ])
    params.delete(key);
  return params;
}
