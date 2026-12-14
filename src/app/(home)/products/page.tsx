import ProductView from "@/modules/products/views/product-view";
import React from "react";

export const revalidate = 60;

export default async function page({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    brand?: string;
    minPrice?: string;
    maxPrice?: string;
    sort?: string;
    page?: string;
    stock?: string;
    sale?: string;
    rating?: string;
  }>;
}) {
  const params = await searchParams;
  return <ProductView filters={params} />;
}
