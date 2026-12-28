import {
  guides,
  path,
  origin,
  deskPath,
  ppiPath,
  bedPath,
  livingPath,
  movingPath,
} from "./catalog";
export default function sitemap() {
  return [
    ...[undefined, ...guides].map((g) => path(g)),
    deskPath,
    ppiPath,
    bedPath,
    livingPath,
    movingPath,
  ].map((route) => ({ url: origin + route }));
}
