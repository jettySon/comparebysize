import { origin } from "./catalog";

export function PageSchema({
  url,
  name,
  description,
}: {
  url: string;
  name: string;
  description: string;
}) {
  const site = {
    "@type": "WebSite",
    "@id": origin + "/#website",
    name: "CompareBySize",
    url: origin + "/",
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            site,
            {
              "@type": "WebPage",
              url,
              name,
              description,
              inLanguage: "en",
              isPartOf: { "@id": site["@id"] },
            },
          ],
        }).replace(/</g, "\\u003c"),
      }}
    />
  );
}
