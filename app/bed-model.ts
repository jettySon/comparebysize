import {
  defaultBedroom,
  readBedroom,
  roomParams,
  roomSize,
  type Bedroom,
} from "./bedroom-model";
import type { Rect } from "./furniture-model";
import type { Unit } from "./model";

type Size = { id: string; name: string; width: number; length: number };
const size = (
  id: string,
  name: string,
  width: number,
  length: number,
): Size => ({ id, name, width, length });
const inches = (id: string, name: string, width: number, length: number) =>
  size(id, name, (width * 254) / 10, (length * 254) / 10);

export const markets = [
  {
    id: "us",
    name: "United States",
    source: "Sleep Foundation",
    url: "https://www.sleepfoundation.org/mattress-sizes",
    sizes: [
      inches("twin", "Twin", 38, 75),
      inches("twin-xl", "Twin XL", 38, 80),
      inches("full", "Full", 54, 75),
      inches("queen", "Queen", 60, 80),
      inches("king", "King", 76, 80),
      inches("cal-king", "California King", 72, 84),
    ],
  },
  {
    id: "uk",
    name: "United Kingdom",
    source: "National Bed Federation",
    url: "https://bedadvice.co.uk/bed-buyers-guide/shopping-for-a-new-bed/",
    sizes: [
      size("small-single", "Small Single", 750, 1900),
      size("single", "Single", 900, 1900),
      size("small-double", "Small Double", 1200, 1900),
      size("double", "Double", 1350, 1900),
      size("king", "King", 1500, 2000),
      size("super-king", "Super King", 1800, 2000),
    ],
  },
  {
    id: "au",
    name: "Australia",
    source: "Sealy Australia",
    url: "https://www.sealy.com.au/mattress-sizes/",
    sizes: [
      size("single", "Single", 915, 1900),
      size("xl", "Single XL", 915, 2030),
      size("king-single", "King Single", 1055, 2030),
      size("double", "Double", 1385, 1900),
      size("queen", "Queen", 1525, 2030),
      size("king", "King", 1835, 2030),
      size("super-king", "Super King", 2030, 2030),
    ],
  },
  {
    id: "de",
    name: "Germany",
    source: "IKEA Germany · Åkrehamn",
    url: "https://www.ikea.com/de/de/p/akrehamn-schaummatratze-fest-weiss-10481640/",
    sizes: [80, 90, 140, 160, 180].map((w) =>
      size(String(w), w + " × 200 cm", w * 10, 2000),
    ),
  },
  {
    id: "jp",
    name: "Japan",
    source: "France Bed Japan",
    url: "https://interior.francebed.co.jp/spring/faq/about-mattress/size.php",
    sizes: [
      size("semi-single", "Semi Single", 850, 1950),
      size("single", "Single", 970, 1950),
      size("semi-double", "Semi Double", 1220, 1950),
      size("double", "Double", 1400, 1950),
      size("wide", "Wide Double", 1540, 1950),
      size("queen", "Queen", 1700, 1950),
      size("king", "King", 1940, 1950),
    ],
  },
  {
    id: "kr",
    name: "South Korea",
    source: "ACE Bed · Royal Ace 80s",
    url: "https://www.acebed.com/product/bed/mattress/view.do?detailsKey=26",
    sizes: [
      size("super-single", "Super Single (SS)", 1100, 2000),
      size("double", "Double (DD)", 1400, 2000),
      size("queen", "Queen (LQ)", 1500, 2000),
      size("king", "King (K)", 1670, 2075),
      size("lk1", "Large King (LK1)", 1800, 2075),
      size("lk2", "Large King (LK2)", 2000, 2075),
    ],
  },
];
export type Bed = Size & { market: string };
export function findBed(key: string): Bed | undefined {
  for (const market of markets) {
    const match = market.sizes.find((s) => market.id + "-" + s.id === key);
    if (match) return { ...match, market: market.id };
  }
  const parts = /^custom-(\d{3,4}(?:\.\d{1,4})?)x(\d{4}(?:\.\d{1,4})?)$/.exec(
    key,
  );
  if (parts) return customBed(Number(parts[1]), Number(parts[2]));
}
export function customBed(width: number, length: number): Bed | undefined {
  if (width >= 600 && width <= 3000 && length >= 1200 && length <= 3000)
    return { market: "custom", id: "custom", name: "Custom", width, length };
}
export function bedKey(b: Bed) {
  return b.market === "custom"
    ? "custom-" + b.width + "x" + b.length
    : b.market + "-" + b.id;
}
export type Beds = {
  mat?: Rect;
  finderAccess?: "all" | "edge";
  a: Bed;
  b: Bed;
  unit: Unit;
  view: "side" | "overlay" | "room";
  room: Bedroom;
  sleepers: 1 | 2;
  height: number;
  pet: boolean;
};
export const initialBeds: Beds = {
  a: findBed("us-queen")!,
  b: findBed("us-king")!,
  unit: "in",
  view: "side",
  room: defaultBedroom,
  sleepers: 2,
  height: 1750,
  pet: false,
};
export function bedQuery(s: Beds) {
  return new URLSearchParams({
    ...(s.mat ? { mat: [s.mat.x, s.mat.y, s.mat.w, s.mat.d].join(",") } : {}),
    ...(s.finderAccess ? { finderAccess: s.finderAccess } : {}),
    a: bedKey(s.a),
    b: bedKey(s.b),
    unit: s.unit,
    view: s.view,
    sleepers: String(s.sleepers),
    height: String(s.height),
    pet: s.pet ? "1" : "0",
    ...(s.view === "room" ||
    (Object.keys(defaultBedroom) as (keyof Bedroom)[]).some((k) =>
      k === "layout"
        ? Object.keys(s.room.layout).length > 0
        : s.room[k] !== defaultBedroom[k],
    )
      ? roomParams(s.room)
      : {}),
  }).toString();
}
export function readBeds(q: URLSearchParams): Beds | null {
  const access = q.get("finderAccess");
  if (
    q.getAll("finderAccess").length > 1 ||
    (access !== null && access !== "all" && access !== "edge")
  )
    return null;
  const room = readBedroom(q);
  if (!room) return null;
  let mat: Rect | undefined;
  if (q.has("mat")) {
    const fields = q.get("mat")!.split(",");
    if (
      q.getAll("mat").length !== 1 ||
      fields.length !== 4 ||
      fields.some((v) => !/^\d{1,5}(?:\.\d{1,4})?$/.test(v))
    )
      return null;
    const [x, y, w, d] = fields.map(Number);
    const size = roomSize(room);
    if (
      w < 200 ||
      d < 200 ||
      x + w > size.width + 1e-7 ||
      y + d > size.depth + 1e-7
    )
      return null;
    mat = { x, y, w, d };
  }
  const defaultParams = new URLSearchParams(bedQuery(initialBeds));
  for (const key of defaultParams.keys())
    if (q.getAll(key).length > 1) return null;
  const get = (key: string) => q.get(key) ?? defaultParams.get(key)!;
  const a = findBed(get("a")),
    b = findBed(get("b")),
    unit = get("unit"),
    view = get("view"),
    sleepers = get("sleepers"),
    pet = get("pet"),
    height = get("height");
  if (
    !a ||
    !b ||
    (unit !== "cm" && unit !== "mm" && unit !== "in") ||
    (view !== "side" && view !== "overlay" && view !== "room") ||
    (sleepers !== "1" && sleepers !== "2") ||
    (pet !== "0" && pet !== "1") ||
    !/^\d{4}$/.test(height) ||
    +height < 1500 ||
    +height > 2100 ||
    +height % 50 !== 0
  )
    return null;
  return {
    a,
    b,
    unit,
    view,
    room,
    sleepers: sleepers === "1" ? 1 : 2,
    ...(mat ? { mat } : {}),
    ...(access ? { finderAccess: access } : {}),
    height: +height,
    pet: pet === "1",
  };
}
export function bedDifference({ a, b, sleepers }: Beds) {
  const width = b.width - a.width;
  return {
    width,
    length: b.length - a.length,
    perPerson: width / sleepers,
    area: ((b.width * b.length) / (a.width * a.length) - 1) * 100,
  };
}
