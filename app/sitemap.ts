import { guides, path, origin, deskPath, bedPath } from "./catalog";
export default function sitemap() {
  return [...[undefined, ...guides].map((g) => path(g)), deskPath, bedPath].map(
    (route) => ({ url: origin + route }),
  );
}
