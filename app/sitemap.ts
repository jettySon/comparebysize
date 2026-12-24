import { guides, path, origin, deskPath, bedPath, livingPath } from "./catalog";
export default function sitemap() {
  return [
    ...[undefined, ...guides].map((g) => path(g)),
    deskPath,
    bedPath,
    livingPath,
  ].map((route) => ({ url: origin + route }));
}
