import { SearchPage, seo, type Query } from "./search";
type Props = { searchParams: Promise<Query> };
export async function generateMetadata({ searchParams }: Props) {
  return seo(await searchParams);
}
export default async function Page({ searchParams }: Props) {
  return <SearchPage query={await searchParams} />;
}
