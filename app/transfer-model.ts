import { deskQuery, readSavedDesk } from "./desk-model";
import { encode } from "./model";
import {
  deskTitle,
  maxName,
  nameKey,
  readLibrary,
  readSavedTV,
  tvTitle,
  type Entry,
} from "./saved-model";

export const keys = { tv: "cbs-comparison", desk: "cbs-desk" };
export const kinds = ["tv", "desk"] as const;
export type Kind = (typeof kinds)[number];
export type Libraries = Record<Kind, Entry[]>;
export const maxBytes = 10 * 1024 * 1024;
const format = "CompareBySize";
const version = 1;

// Rebuild queries from validated model fields. This also makes equivalent
// settings match even when parameter order or omitted defaults differ.
export function canonical(kind: Kind, raw: string) {
  if (kind === "tv") {
    const state = readSavedTV(raw);
    return state && encode(state);
  }
  const state = readSavedDesk(raw);
  return state && deskQuery(state);
}

export function snapshot(storage: Storage) {
  const tv = storage.getItem(keys.tv);
  const desk = storage.getItem(keys.desk);
  const a = readLibrary(tv, readSavedTV, tvTitle);
  const b = readLibrary(desk, readSavedDesk, deskTitle);
  return {
    raw: { tv, desk },
    lists: { tv: a.entries, desk: b.entries },
    damaged: { tv: a.damaged, desk: b.damaged },
  };
}

export function exportText(data: Libraries) {
  const clean = (kind: Kind) =>
    data[kind].map(({ name, query }) => {
      const safe = canonical(kind, query);
      if (!safe) throw new Error("Invalid settings");
      return { name, query: safe };
    });
  return JSON.stringify({
    format,
    version,
    tv: clean("tv"),
    desk: clean("desk"),
  });
}

export function parseBackup(text: string): Libraries | null {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    return null;
  }
  if (
    file?.format !== format ||
    file.version !== version ||
    Object.keys(file).length !== 4
  )
    return null;
  const lists: Libraries = { tv: [], desk: [] };
  for (const kind of kinds) {
    if (!Array.isArray(file[kind])) return null;
    const seen = new Set<string>();
    for (const row of file[kind]) {
      if (
        typeof row?.name !== "string" ||
        typeof row.query !== "string" ||
        Object.keys(row).length !== 2 ||
        row.name.length > maxName ||
        row.query.length > 2048 ||
        /[\r\n\0]/.test(row.name)
      )
        return null;
      const name = row.name.trim();
      const id = nameKey(name);
      const query = canonical(kind, row.query);
      if (!name || seen.has(id) || !query) return null;
      seen.add(id);
      lists[kind].push({ name, query });
    }
  }
  return lists.tv.length + lists.desk.length ? lists : null;
}

export function planImport(
  current: ReturnType<typeof snapshot>,
  file: Libraries,
) {
  let renamed = 0,
    skipped = 0;
  const added: Libraries = { tv: [], desk: [] };
  for (const kind of kinds) {
    if (!file[kind].length) continue;
    if (current.damaged[kind]) return null;
    const existing = new Map(
      current.lists[kind].map(({ name, query }) => [
        nameKey(name),
        canonical(kind, query),
      ]),
    );
    // Reserve the file's original names so a collision cannot take a later row's name.
    const reserved = new Set(file[kind].map((e) => nameKey(e.name)));
    for (const item of file[kind]) {
      let name = item.name;
      let id = nameKey(name);
      let n = 2;
      while (
        (name !== item.name && reserved.has(id)) ||
        (existing.has(id) && existing.get(id) !== item.query)
      ) {
        const suffix = " (" + n++ + ")";
        const stem = item.name
          .slice(0, maxName - suffix.length)
          .replace(/[\uD800-\uDBFF]$/, "")
          .trimEnd();
        name = stem + suffix;
        id = nameKey(name);
      }
      if (existing.get(id) === item.query) {
        skipped++;
        continue;
      }
      if (name !== item.name) renamed++;
      existing.set(id, item.query);
      added[kind].push({ name, query: item.query });
    }
  }
  return { current, added, renamed, skipped };
}

export type ImportPlan = NonNullable<ReturnType<typeof planImport>>;

// localStorage has no transaction across keys. Check the preview against
// both lists first, then roll back an earlier write if a later write fails.
export function applyImport(storage: Storage, { current, added }: ImportPlan) {
  const changes = kinds.filter((kind) => added[kind].length > 0);
  if (changes.some((k) => storage.getItem(keys[k]) !== current.raw[k]))
    return false;
  const written: Kind[] = [];
  try {
    for (const k of changes) {
      storage.setItem(
        keys[k],
        JSON.stringify([...added[k], ...current.lists[k]]),
      );
      written.push(k);
    }
  } catch (error) {
    for (const k of written) {
      const before = current.raw[k];
      if (before === null) storage.removeItem(keys[k]);
      else storage.setItem(keys[k], before);
    }
    throw error;
  }
  return true;
}
