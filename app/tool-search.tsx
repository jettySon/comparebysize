import { origin } from "./catalog";
import type { Query } from "./link-params";
import { PageSchema } from "./page-schema";

export function toolSearch(path: string, name: string, description: string) {
  const url = origin + path;
  const title = name + " | CompareBySize";
  return {
    async metadata({ searchParams }: { searchParams: Promise<Query> }) {
      return {
        title,
        description,
        alternates: { canonical: url },
        robots: {
          index: !Object.keys(await searchParams).length,
          follow: true,
        },
        openGraph: { title, description, url, siteName: "CompareBySize" },
      };
    },
    Schema({ query }: { query: Query }) {
      return Object.keys(query).length ? null : (
        <PageSchema url={url} name={name} description={description} />
      );
    },
  };
}
