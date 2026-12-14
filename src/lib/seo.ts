export const SITE_URL = process.env.NEXT_PUBLIC_BETTER_AUTH_URL || "https://gamzkit.com";

/** JSON for a <script type="application/ld+json">; "<" is escaped so text cannot close the tag. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

export function productSchema(p: {
  name: string; slug: string; description: string; images: string[]; sku: string | null;
  brand: string | null; price: number; stock: number; rating: number | null; reviews: number;
}) {
  const url = `${SITE_URL}/products/${p.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    image: p.images.map((i) => new URL(i, SITE_URL).href),
    ...(p.sku ? { sku: p.sku } : {}),
    ...(p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}),
    // Ratings are included only when real approved reviews exist.
    ...(p.reviews && p.rating
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: Number(p.rating.toFixed(1)), reviewCount: p.reviews } }
      : {}),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "BDT",
      price: p.price.toFixed(2),
      availability: `https://schema.org/${p.stock > 0 ? "InStock" : "OutOfStock"}`,
    },
  };
}
