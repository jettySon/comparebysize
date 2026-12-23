import { guides, path, origin, deskPath } from "./catalog";
export default function sitemap() {
  return [...[undefined, ...guides].map((g) => path(g)), deskPath].map(
    (route) => ({ url: origin + route }),
  );
}
