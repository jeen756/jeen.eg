import { rows } from "./data";

export const entities = {
  products:
    "name slug category_id position description price sale_price material care size_guide published featured new_arrival",
  product_variants: "product_id size color sku stock low_stock",
  product_images: "product_id kind position url",
  categories: "name",
  collections: "name position cover visible",
  collection_products: "collection_id product_id",
  shipping_zones: "name fee",
  discount_codes: "code kind value minimum expires_at usage_limit",
  homepage_sections: "name position visible",
  navigation_links: "name path position",
  content_pages: "id title body published",
};

export type Entity = keyof typeof entities;
export type CatalogRow = Record<string, any>;
export type References = Partial<Record<string, CatalogRow[]>>;

export const entityLabels: Record<Entity, string> = {
  products: "product",
  product_variants: "variant",
  product_images: "media file",
  categories: "category",
  collections: "collection",
  collection_products: "collection item",
  shipping_zones: "shipping zone",
  discount_codes: "discount",
  homepage_sections: "homepage section",
  navigation_links: "navigation link",
  content_pages: "page",
};

export const pageTitles: Record<Entity, string> = {
  products: "Products",
  product_variants: "Inventory",
  product_images: "Product media",
  categories: "Categories",
  collections: "Collections",
  collection_products: "Collection items",
  shipping_zones: "Shipping zones",
  discount_codes: "Discounts",
  homepage_sections: "Homepage sections",
  navigation_links: "Navigation links",
  content_pages: "Pages",
};

export function stockStatus(variant: CatalogRow) {
  if (variant.stock === 0) return "out";
  return variant.stock <= variant.low_stock ? "low" : "in";
}

type StockSummary = {
  count: number;
  quantity: number;
  keywords: string[];
};

export async function loadCatalog(table: Entity) {
  const fields = entities[table].split(" ");
  const [records, products, categories, collections, images, variants] =
    await Promise.all([
      rows(table),
      fields.includes("product_id") ? rows("products", "id,name,slug") : [],
      fields.includes("category_id") ? rows("categories", "id,name") : [],
      fields.includes("collection_id") ? rows("collections", "id,name") : [],
      table === "products" || table === "product_variants"
        ? rows("product_images", "id,product_id,kind,url,position")
        : [],
      table === "products"
        ? rows("product_variants", "id,product_id,stock,sku,color,size")
        : [],
    ]);
  const refs: References = {};
  if (fields.includes("product_id")) refs.product_id = products;
  if (fields.includes("category_id")) refs.category_id = categories;
  if (fields.includes("collection_id")) refs.collection_id = collections;

  const names = new Map<string, string>();
  for (const list of Object.values(refs)) {
    list?.sort((a, b) => a.name.localeCompare(b.name));
    for (const item of list ?? []) names.set(item.id, item.name);
  }

  const thumbnails = new Map<string, string>();
  for (const image of images.sort((a, b) => a.position - b.position)) {
    if (image.kind === "video" || /\.(mp4|webm)(\?|$)/i.test(image.url))
      continue;
    if (image.kind === "front" || !thumbnails.has(image.product_id))
      thumbnails.set(image.product_id, image.url);
  }
  const stock = new Map<string, StockSummary>();
  for (const variant of variants) {
    const summary = stock.get(variant.product_id) ?? {
      count: 0,
      quantity: 0,
      keywords: [] as string[],
    };
    summary.count++;
    summary.quantity += variant.stock;
    summary.keywords.push(variant.sku, variant.color, variant.size);
    stock.set(variant.product_id, summary);
  }

  records.sort(
    (a, b) =>
      (a.position ?? 0) - (b.position ?? 0) ||
      String(
        names.get(a.product_id) ?? a.name ?? a.title ?? a.code ?? "",
      ).localeCompare(
        String(names.get(b.product_id) ?? b.name ?? b.title ?? b.code ?? ""),
      ) ||
      String(a.sku ?? "").localeCompare(String(b.sku ?? "")),
  );
  return { records, refs, names, thumbnails, stock };
}

export type CatalogData = Awaited<ReturnType<typeof loadCatalog>>;
