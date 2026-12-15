export type Period = "Daily" | "Weekly" | "Monthly";
export interface Range {
  from: string;
  through: string;
}
export interface Sale {
  id: string;
  created_at: string;
  status: string;
  total: number;
  customer: string;
  phone: string;
  payments: { verified: boolean } | null;
  order_items: {
    variant_id: string;
    qty: number;
    price: number;
    description: string;
  }[];
}

const day = 86400000;
export const dateKey = (time: number) =>
  new Date(time).toISOString().slice(0, 10);
export function lastDays(count: number, through = dateKey(Date.now())): Range {
  return { from: dateKey(Date.parse(through) - (count - 1) * day), through };
}
export function priorRange({ from, through }: Range): Range {
  const start = Date.parse(from);
  return {
    from: dateKey(start - (Date.parse(through) - start + day)),
    through: dateKey(start - day),
  };
}
function bucket(time: number, period: Period) {
  if (period === "Monthly") return dateKey(time).slice(0, 7) + "-01";
  if (period === "Weekly")
    return dateKey(time - ((new Date(time).getUTCDay() + 6) % 7) * day);
  return dateKey(time);
}
export function isActive(sale: Sale) {
  return !["Cancelled", "Returned", "Pending"].includes(sale.status);
}
export function summarize(orders: Sale[]) {
  const active = orders.filter(isActive);
  const sales = active.reduce((total, o) => total + Number(o.total), 0);
  return {
    revenue: active.reduce(
      (total, o) => (o.payments?.verified ? total + Number(o.total) : total),
      0,
    ),
    orders: orders.length,
    customers: new Set(orders.map((o) => o.phone)).size,
    average: active.length ? sales / active.length : 0,
    sales,
    confirmed: active.length,
  };
}

export function trend(orders: Sale[], range: Range, period: Period) {
  const groups = new Map<string, Sale[]>();
  const end = Date.parse(range.through);
  for (let time = Date.parse(range.from); time <= end; time += day) {
    const key = bucket(time, period);
    if (!groups.has(key)) groups.set(key, []);
  }
  for (const order of orders)
    groups.get(bucket(Date.parse(order.created_at), period))?.push(order);
  return Array.from(groups, ([date, items]) => ({ date, ...summarize(items) }));
}

export function topItems(
  orders: Sale[],
  productByVariant: Map<string, string>,
) {
  const products = new Map<
    string,
    { id: string; label: string; qty: number; amount: number }
  >();
  const descriptions = new Map<string, number>();
  for (const order of orders) {
    if (!isActive(order)) continue;
    for (const item of order.order_items) {
      const id = productByVariant.get(item.variant_id) || item.description;
      const product = products.get(id) ?? {
        id,
        label: item.description,
        qty: 0,
        amount: 0,
      };
      product.qty += item.qty;
      product.amount += item.qty * item.price;
      products.set(id, product);
      descriptions.set(
        item.description,
        (descriptions.get(item.description) || 0) + item.qty,
      );
    }
  }
  return {
    products: Array.from(products.values()).sort((a, b) => b.qty - a.qty),
    best: Array.from(descriptions)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10),
  };
}
