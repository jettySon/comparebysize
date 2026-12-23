import { deflateSync, inflateSync } from "fflate";
import { deskPath } from "./catalog";
import { initialSeat, readSavedDesk } from "./desk-model";
import {
  deskTitle,
  maxName,
  readSavedTV,
  tvTitle,
  type Entry,
} from "./saved-model";
import { canonical, type Kind } from "./transfer-model";

// Version 1 stores values in a fixed order to keep the QR readable on small
// screens. Keep this order stable even if the shared URL field order changes.
const tv = "sizes base unit view align distance wall height";
const monitor =
  "diagonal ratio portrait angle bezel thickness standWidth standDepth";
const fields = {
  tv: tv.split(" "),
  room: (
    tv +
    " camera tv eye seat width depth ceiling mount finish rotation zoom outline"
  ).split(" "),
  desk: [
    ..."width depth gap unit view distance eye offset turn tilt orbit".split(
      " ",
    ),
    ...["l_", "r_"].flatMap((side) => monitor.split(" ").map((k) => side + k)),
  ],
};
const prefix = "#qr=1.";
const validName = (name: string) =>
  name.length <= maxName && !/[\r\n\0]/.test(name);

function pack(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export function qrURL(
  origin: string,
  kind: Kind,
  entry: Entry,
  includeName = true,
) {
  const query = canonical(kind, entry.query);
  if (!query || !validName(entry.name)) return null;
  const params = new URLSearchParams(query);
  const form = kind === "desk" ? "desk" : params.has("camera") ? "room" : "tv";
  if (form === "desk") {
    for (const [key, value] of Object.entries(initialSeat))
      if (!params.has(key)) params.set(key, String(value));
  }
  if (
    [...params].length !== fields[form].length ||
    !fields[form].every((k) => params.has(k))
  )
    return null;
  const values = fields[form].map((k) => params.get(k));
  const text = [form, includeName ? entry.name : "", ...values].join("\n");
  const url = new URL(kind === "desk" ? deskPath : "/", origin);
  url.hash = prefix + pack(deflateSync(new TextEncoder().encode(text + "\n")));
  return url.href;
}

export function readQR(kind: Kind, hash: string): Entry | null {
  if (!hash.startsWith(prefix) || hash.length > 1600) return null;
  const token = hash.slice(prefix.length);
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const bytes = atob(token.replaceAll("-", "+").replaceAll("_", "/"));
    const data = Uint8Array.from(bytes, (c) => c.charCodeAt(0));
    if (pack(data) !== token) return null;
    // Bound the output before decoding an untrusted URL. A full buffer may
    // have been truncated, so reject it even if the prefix looks valid.
    const out = new Uint8Array(1024);
    const decoded = inflateSync(data, { out });
    if (decoded.length >= out.length || decoded.at(-1) !== 10) return null;
    const text = new TextDecoder("utf-8", { fatal: true }).decode(
      decoded.subarray(0, -1),
    );
    const [form, name, ...values] = text.split("\n");
    if (form !== "tv" && form !== "room" && form !== "desk") return null;
    if (
      (form === "desk") !== (kind === "desk") ||
      values.length !== fields[form].length ||
      !validName(name) ||
      values.some((v) => !v)
    )
      return null;
    const params = new URLSearchParams();
    fields[form].forEach((key, i) => params.set(key, values[i]));
    const query = canonical(kind, params.toString());
    if (!query) return null;
    return {
      name:
        name.trim() ||
        (kind === "tv"
          ? tvTitle(readSavedTV(query)!)
          : deskTitle(readSavedDesk(query)!)),
      query,
    };
  } catch {
    return null;
  }
}
