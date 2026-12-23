import { guides } from "../catalog";
import { SearchPage, seo, type Query } from "../search";
type Props = { searchParams: Promise<Query> };
export function comparisonRoute(pair: string) {
  const guide = guides.find((g) => g.pair === pair);
  if (!guide) throw new Error("Missing TV guide");
  return {
    async metadata({ searchParams }: Props) {
      return seo(await searchParams, guide);
    },
    async Page({ searchParams }: Props) {
      return <SearchPage query={await searchParams} guide={guide} />;
    },
  };
}
