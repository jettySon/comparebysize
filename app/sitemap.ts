import {
  guides,
  path,
  origin,
  deskPath,
  bedPath,
  livingPath,
  movingPath,
} from "./catalog";
export default function sitemap() {
  return [
    ...[undefined, ...guides].map((g) => path(g)),
    deskPath,
    bedPath,
    livingPath,
    movingPath,
  ].map((route) => ({ url: origin + route }));
}
