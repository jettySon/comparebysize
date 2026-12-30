import {
  guides,
  path,
  origin,
  deskPath,
  ppiPath,
  tirePath,
  finderPath,
  heightPath,
  bedPath,
  livingPath,
  movingPath,
} from "./catalog";
export default function sitemap() {
  return [
    ...[undefined, ...guides].map((g) => path(g)),
    deskPath,
    ppiPath,
    tirePath,
    finderPath,
    heightPath,
    bedPath,
    livingPath,
    movingPath,
  ].map((route) => ({ url: origin + route }));
}
