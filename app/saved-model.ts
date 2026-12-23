import { initial, parse, type State } from "./model";
import type { Desk } from "./desk-model";

export const tvTitle = (s: State) => s.sizes.map((d) => d + "″").join(" vs ");
export const deskTitle = ({ left, right }: Desk) =>
  [left, right]
    .map((m) => m.diagonal + "″" + (m.portrait ? " vertical" : ""))
    .join(" + ");

export type Entry = { name: string; query: string };
export const maxName = 60;

export function readSavedTV(raw: string) {
  const params = new URLSearchParams(raw);
  // Shared links can be partial. Device saves include every base setting.
  return Object.keys(initial).every((key) => params.has(key))
    ? parse(raw)
    : null;
}

export const nameKey = (name: string) => name.normalize().toLowerCase();

export function sameName(a: string, b: string) {
  return nameKey(a) === nameKey(b);
}

export function suggestName(base: string, entries: Entry[]) {
  const taken = new Set(entries.map(({ name }) => nameKey(name)));
  let name = base;
  for (let n = 2; taken.has(nameKey(name)); n++) name = base + " (" + n + ")";
  return name;
}

// Before named saves, each key held one encoded query. Upgrade in memory
// and persist only on the next explicit edit, in a single storage operation.
export function readLibrary<T>(
  raw: string | null,
  decode: (query: string) => T | null,
  title: (state: T) => string,
) {
  const entries: Entry[] = [];
  if (raw === null) return { entries, damaged: false };
  if (!raw.startsWith("[")) {
    const value = decode(raw);
    if (value) entries.push({ name: title(value), query: raw });
    return { entries, damaged: !value };
  }
  let items: unknown;
  try {
    items = JSON.parse(raw);
  } catch {
    return { entries, damaged: true };
  }
  if (!Array.isArray(items)) return { entries, damaged: true };
  const names = new Set<string>();
  for (const item of items) {
    if (typeof item?.name !== "string" || typeof item.query !== "string")
      continue;
    const name = item.name.trim();
    const key = nameKey(name);
    if (!name || name.length > maxName || names.has(key) || !decode(item.query))
      continue;
    names.add(key);
    entries.push({ name, query: item.query });
  }
  return { entries, damaged: entries.length !== items.length };
}
