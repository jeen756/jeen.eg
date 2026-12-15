import { rows, client } from "./data";
import type { Sale, Range } from "./analytics";

type Product = { id: string; name: string };
type Variant = {
  id: string;
  product_id: string;
  sku: string;
  stock: number;
  low_stock: number;
  size: string;
  color: string;
};
type Image = {
  id: string;
  product_id: string;
  url: string;
  kind: string;
  position: number;
};

export async function inventory() {
  const [products, variants, images] = await Promise.all([
    rows<Product>("products", "id,name"),
    rows<Variant>(
      "product_variants",
      "id,product_id,stock,low_stock,sku,size,color",
    ),
    rows<Image>("product_images", "id,product_id,kind,url,position"),
  ]);
  const thumbnails = new Map<string, string>();
  for (const i of images.sort((a, b) => a.position - b.position)) {
    if (i.kind === "video" || /\.(mp4|webm)(\?|$)/i.test(i.url)) continue;
    if (!thumbnails.has(i.product_id) || i.kind === "rack")
      thumbnails.set(i.product_id, i.url);
  }
  return {
    names: new Map(products.map((p) => [p.id, p.name])),
    thumbnails,
    productByVariant: new Map(variants.map((v) => [v.id, v.product_id])),
    alerts: variants
      .filter((v) => v.stock === 0 || v.stock <= v.low_stock)
      .sort((a, b) => a.stock - b.stock),
  };
}
export type Inventory = Awaited<ReturnType<typeof inventory>>;
export async function sales(range: Range) {
  const all: Sale[] = [];
  const end = new Date(range.through);
  end.setUTCDate(end.getUTCDate() + 1);
  for (let offset = 0; ; offset += 500) {
    let query = client
      .from("orders")
      .select(
        "id,total,status,created_at,customer:delivery->>name,phone:delivery->>phone,payments(verified),order_items(variant_id,description,qty,price)",
      )
      .lt("created_at", end.toISOString())
      .order("created_at", { ascending: false })
      .order("id");
    if (range.from) query = query.gte("created_at", range.from + "T00:00:00Z");
    const { data, error } = await query.range(offset, offset + 499);
    if (error) throw new Error(error.message);
    all.push(...(data as unknown as Sale[]));
    if (data.length < 500) return all;
  }
}
