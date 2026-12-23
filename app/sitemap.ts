import { guides, path, origin } from "./catalog";
export default function sitemap() {
  return [undefined, ...guides].map((g) => ({ url: origin + path(g) }));
}
