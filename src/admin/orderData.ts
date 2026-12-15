import { client } from "./data";

export const statuses = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Returned",
] as const;
type Status = (typeof statuses)[number];

export type Delivery = Record<string, string> & { name: string; phone: string };
export type Order = {
  id: string;
  created_at: string;
  status: Status;
  delivery: Delivery;
  total: number;
};
export type OrderSummary = Order & {
  payments: { method: string; verified: boolean } | null;
};
export type OrderDetail = Order & {
  notes: string | null;
  shipment: string | null;
  subtotal: number;
  shipping: number;
  discount: number;
  payments: {
    method: string;
    reference: string | null;
    proof: string | null;
    verified: boolean;
  } | null;
  order_items: {
    id: string;
    description: string;
    qty: number;
    price: number;
  }[];
  order_status_history: { id: string; status: Status; created_at: string }[];
};

export type Customer = {
  delivery: Delivery;
  orders: Order[];
  total: number;
};

// The SQL function validates these transitions again and handles any restocking.
export function nextStatuses(status: Status): Status[] {
  if (status === "Delivered") return ["Delivered", "Returned"];
  if (status === "Returned" || status === "Cancelled") return [status];
  return statuses.filter((s) => s !== "Returned");
}

// Each checkout creates a fresh customer record. Group orders by the delivery
// phone and retain the most recent address from the selected time period.
export function groupCustomers(orders: Order[]) {
  const customers = new Map<string, Customer>();
  for (const order of orders) {
    const phone = order.delivery.phone;
    const customer = customers.get(phone) ?? {
      delivery: order.delivery,
      orders: [],
      total: 0,
    };
    customer.orders.push(order);
    if (!["Pending", "Cancelled", "Returned"].includes(order.status)) {
      customer.total += Number(order.total);
    }
    customers.set(phone, customer);
  }
  return Array.from(customers.values());
}

export function paymentLabel(method?: string) {
  switch (method) {
    case "cod":
      return "Cash on delivery";
    case "instapay":
      return "InstaPay";
    case "vodafone":
      return "Vodafone Cash";
    default:
      return method || "—";
  }
}

export const pageSize = 10;
export const orderColumns = "id,created_at,status,delivery,total";
export const summaryColumns = orderColumns + ",payments(method,verified)";
const fullColumns =
  orderColumns +
  ",customer_id,subtotal,shipping,discount,notes,shipment,updated_at,order_items(*),order_status_history(*)";
export const detailColumns =
  fullColumns + ",payments(method,verified,reference,proof)";
// Keep private tracking tokens and proof paths out of downloads.
export const exportColumns =
  fullColumns +
  ",payments(id,order_id,method,reference,verified,created_at,updated_at)";

export type OrderFilters = { status: string; from: string; through: string };

export function orderQuery(
  columns: string,
  filters: OrderFilters,
  count = false,
) {
  const { status, from, through } = filters;
  let query = client
    .from("orders")
    .select(columns, count ? { count: "exact" } : {})
    .order("created_at", { ascending: false })
    .order("id");
  if (status) query = query.eq("status", status);
  if (from) query = query.gte("created_at", from + "T00:00:00Z");
  if (through) {
    const end = new Date(through + "T00:00:00Z");
    end.setUTCDate(end.getUTCDate() + 1);
    query = query.lt("created_at", end.toISOString());
  }
  return query;
}

export function matchesOrder(order: Order, term: string) {
  return [order.id, order.status, ...Object.values(order.delivery)].some(
    (value) => String(value).toLowerCase().includes(term),
  );
}
