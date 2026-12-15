import React, { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ChevronRight, Download } from "lucide-react";
import { csv, rows } from "./data";
import {
  Dialog,
  Empty,
  PageTitle,
  Pagination,
  SearchField,
  StatusBadge,
  formatDate,
  formatMoney,
} from "./ui";
import OrderPage, { DeliveryDetails } from "./OrderPage";
import {
  exportColumns,
  groupCustomers,
  matchesOrder,
  orderColumns,
  orderQuery,
  pageSize,
  paymentLabel,
  statuses,
  summaryColumns,
  type Customer,
  type Order,
  type OrderFilters,
  type OrderSummary,
} from "./orderData";
import "./operations.css";

type Contact = {
  id: string;
  created_at: string;
  email: string;
  name?: string;
  message?: string;
};
type Tab = "Orders" | "Customers" | "Messages" | "Newsletter";
const placeholders = {
  Orders: "Search orders, customers or phones",
  Customers: "Search customers or orders",
  Messages: "Search messages",
  Newsletter: "Search subscribers",
};
const titles = {
  Orders: "orders",
  Customers: "customers",
  Messages: "messages",
  Newsletter: "subscribers",
};

function OrderTable({ orders }: { orders: OrderSummary[] }) {
  return (
    <table className="op-table op-orders">
      <thead>
        <tr>
          <th>Order</th>
          <th className="op-wide">Date</th>
          <th>Customer</th>
          <th className="op-wide">Payment</th>
          <th>Status</th>
          <th className="op-amount">Total</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => (
          <tr key={order.id}>
            <td>
              <Link
                className="op-open"
                to={"/admin/orders/" + order.id}
                title={order.id}
              >
                #{order.id.slice(0, 8).toUpperCase()}
                <small className="op-small muted">
                  {formatDate(order.created_at)}
                </small>
              </Link>
            </td>
            <td className="op-wide">{formatDate(order.created_at)}</td>
            <td>
              {order.delivery.name}
              <small className="muted">{order.delivery.phone}</small>
            </td>
            <td className="op-wide">
              {order.payments?.verified ? "Verified" : "Unverified"}
              <small className="muted">
                {paymentLabel(order.payments?.method)}
              </small>
            </td>
            <td>
              <StatusBadge status={order.status} />
            </td>
            <td className="op-amount">
              <strong>{formatMoney(order.total)}</strong>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CustomerTable({ customers }: { customers: Customer[] }) {
  const [selected, select] = useState<Customer>();
  return (
    <>
      <table className="op-table op-customers">
        <thead>
          <tr>
            <th>Customer</th>
            <th className="op-wide">Phone</th>
            <th className="op-wide">Location</th>
            <th>Orders</th>
            <th className="op-wide">Last order</th>
            <th className="op-amount">Active sales</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => {
            const { name, email, phone, city, governorate } = customer.delivery;
            return (
              <tr key={phone}>
                <td>
                  <button
                    className="op-open plain"
                    onClick={() => select(customer)}
                  >
                    <span className="op-avatar" aria-hidden>
                      {name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join("")
                        .toUpperCase()}
                    </span>
                    <span>
                      {name}
                      <small className="op-wide muted">{email}</small>
                      <small className="op-small muted">{phone}</small>
                    </span>
                  </button>
                </td>
                <td className="op-wide">{phone}</td>
                <td className="op-wide">{city || governorate || "—"}</td>
                <td>
                  {customer.orders.length}
                  <small className="op-small muted">
                    {customer.orders.length === 1 ? "order" : "orders"}
                  </small>
                </td>
                <td className="op-wide">
                  {formatDate(customer.orders[0].created_at)}
                </td>
                <td className="op-amount">
                  <strong>{formatMoney(customer.total)}</strong>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {selected && (
        <Dialog
          title={selected.delivery.name}
          onClose={() => select(undefined)}
        >
          <DeliveryDetails delivery={selected.delivery} />
          <div className="op-pair op-total">
            <h3>Active sales</h3>
            {formatMoney(selected.total)}
          </div>
          <p className="muted">
            Excludes pending, cancelled and returned orders.
          </p>
          {selected.orders.map((order) => (
            <Link
              key={order.id}
              to={"/admin/orders/" + order.id}
              className="op-history"
            >
              <span>
                #{order.id.slice(0, 8).toUpperCase()}
                <small className="muted">{formatDate(order.created_at)}</small>
              </span>
              <StatusBadge status={order.status} />
              <span>{formatMoney(order.total)}</span>
              <ChevronRight size={15} />
            </Link>
          ))}
        </Dialog>
      )}
    </>
  );
}

function InboxTable({
  records,
  messages,
}: {
  records: Contact[];
  messages: boolean;
}) {
  const [selected, select] = useState<Contact>();
  return (
    <>
      <table className="op-table">
        <thead>
          <tr>
            <th>{messages ? "Sender" : "Subscriber"}</th>
            {messages && <th className="op-wide">Message</th>}
            <th className="op-amount">
              {messages ? "Received" : "Subscribed"}
            </th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              <td>
                <button
                  className="op-open plain"
                  onClick={() => select(record)}
                >
                  <span>
                    {record.name || record.email}
                    {record.name && (
                      <small className="muted">{record.email}</small>
                    )}
                  </span>
                </button>
              </td>
              {messages && (
                <td className="op-wide">
                  <span className="op-truncate">{record.message}</span>
                </td>
              )}
              <td className="op-amount">{formatDate(record.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {selected && (
        <Dialog
          title={selected.name || "Subscriber details"}
          onClose={() => select(undefined)}
        >
          <div className="op-message">
            <strong>{selected.email}</strong>
            {selected.message && <p>{selected.message}</p>}
            <dl className="op-address">
              {Object.entries(selected)
                .filter(([key]) => !["name", "email", "message"].includes(key))
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{key.replaceAll("_", " ")}</dt>
                    <dd>{String(value)}</dd>
                  </div>
                ))}
            </dl>
          </div>
        </Dialog>
      )}
    </>
  );
}

type ListData =
  | { kind: "orders"; records: OrderSummary[]; total?: number }
  | { kind: "customers"; records: Order[] }
  | { kind: "contacts"; records: Contact[] };

function newest(a: { created_at: string }, b: { created_at: string }) {
  return b.created_at.localeCompare(a.created_at);
}

// Normal order browsing uses server pagination. A phone may span many orders,
// and partial ID or address search must include matches beyond the first page.
async function load(
  tab: Tab,
  page: number,
  filters: OrderFilters,
): Promise<ListData> {
  if (tab === "Orders") {
    if (page) {
      const start = (page - 1) * pageSize;
      const { data, error, count } = await orderQuery(
        summaryColumns,
        filters,
        true,
      )
        .range(start, start + pageSize - 1)
        .overrideTypes<OrderSummary[], { merge: false }>();
      if (error) throw Error(error.message);
      return { kind: "orders", records: data, total: count ?? data.length };
    }
    return {
      kind: "orders",
      records: (await rows<OrderSummary>("orders", summaryColumns)).sort(
        newest,
      ),
    };
  }
  if (tab === "Customers")
    return {
      kind: "customers",
      records: (await rows<Order>("orders", orderColumns)).sort(newest),
    };
  return {
    kind: "contacts",
    records: (
      await rows<Contact>(
        tab === "Messages" ? "contact_messages" : "newsletter_subscribers",
      )
    ).sort(newest),
  };
}

function filterList(data: ListData, term: string, filters: OrderFilters) {
  const inRange = (item: Order | Contact) => {
    const day = item.created_at.slice(0, 10);
    return (
      (!filters.from || day >= filters.from) &&
      (!filters.through || day <= filters.through)
    );
  };
  function match(order: Order) {
    return (
      inRange(order) &&
      (!filters.status || order.status === filters.status) &&
      matchesOrder(order, term)
    );
  }
  switch (data.kind) {
    case "contacts":
      return {
        kind: data.kind,
        records: data.records.filter(
          (x) =>
            inRange(x) &&
            Object.values(x).some((value) =>
              String(value).toLowerCase().includes(term),
            ),
        ),
      };
    case "customers":
      return {
        kind: data.kind,
        records: groupCustomers(data.records.filter(match)),
      };
    case "orders":
      return data.total !== undefined
        ? data
        : { kind: data.kind, records: data.records.filter(match) };
  }
}

async function exportOrders(filters: OrderFilters, matches?: OrderSummary[]) {
  const records: Record<string, unknown>[] = [];
  const batch = matches ? 50 : 500;
  for (let start = 0; ; start += batch) {
    const request = orderQuery(exportColumns, filters);
    const { data, error } = await (
      matches
        ? request.in(
            "id",
            matches.slice(start, start + batch).map((order) => order.id),
          )
        : request.range(start, start + batch - 1)
    ).overrideTypes<Record<string, unknown>[], { merge: false }>();
    if (error) throw Error(error.message);
    records.push(...data);
    if (matches ? start + batch >= matches.length : data.length < batch) break;
  }
  csv(records, "jeen-orders.csv");
}

const blankFilters = { status: "", from: "", through: "" };

function Directory({ tab }: { tab: Tab }) {
  const [params] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") || "");
  const [filters, setFilters] = useState<OrderFilters>({
    status:
      tab === "Orders"
        ? statuses.find((s) => s === params.get("status")) || ""
        : "",
    from: "",
    through: "",
  });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListData>();
  const [error, setError] = useState("");
  const [retry, refresh] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const term = query.trim().toLowerCase();
  const serverPage = tab === "Orders" && !term ? page : 0;
  const serverFilters = serverPage ? filters : blankFilters;

  useEffect(() => {
    let active = true;
    setData(undefined);
    setError("");
    load(tab, serverPage, serverFilters)
      .then((records) => {
        if (active) setData(records);
      })
      .catch((error) => {
        if (active) setError(error.message);
      });
    return () => {
      active = false;
    };
  }, [tab, serverPage, serverFilters, retry]);

  const result = data && filterList(data, term, filters);
  const count =
    result?.kind === "orders"
      ? (result.total ?? result.records.length)
      : (result?.records.length ?? 0);
  const start = serverPage ? 0 : (page - 1) * pageSize;
  const end = start + pageSize;

  function change(field: keyof OrderFilters, value: string) {
    setFilters({ ...filters, [field]: value });
    setPage(1);
  }

  async function download() {
    if (!result || exporting) return;
    setExporting(true);
    setExportError("");
    try {
      if (result.kind === "orders")
        await exportOrders(filters, serverPage ? undefined : result.records);
      else if (result.kind === "customers")
        csv(
          result.records.map((c) => ({
            ...c.delivery,
            orders: c.orders.map((order) => order.id),
            total: c.total,
          })),
          "jeen-customers.csv",
        );
      else csv(result.records, "jeen-" + tab.toLowerCase() + ".csv");
    } catch {
      setExportError("Export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageTitle
        title={tab}
        actions={
          <button onClick={download} disabled={!count || exporting}>
            <Download size={16} />
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
        }
      />
      {exportError && <div role="alert">{exportError}</div>}
      <section className="panel">
        <div className="toolbar op-filters">
          <SearchField
            placeholder={placeholders[tab]}
            value={query}
            onChange={(value) => {
              setQuery(value);
              setPage(1);
            }}
          />
          {tab === "Orders" && (
            <select
              aria-label="Order status"
              value={filters.status}
              onChange={(e) => change("status", e.target.value)}
            >
              <option value="">All statuses</option>
              {statuses.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          )}
          <label>
            From
            <input
              type="date"
              max={filters.through}
              value={filters.from}
              onChange={(e) => change("from", e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              min={filters.from}
              value={filters.through}
              onChange={(e) => change("through", e.target.value)}
            />
          </label>
          {(query || filters.from || filters.through || filters.status) && (
            <button
              className="plain"
              onClick={() => {
                setQuery("");
                setFilters(blankFilters);
                setPage(1);
              }}
            >
              Clear
            </button>
          )}
        </div>
        {error ? (
          <div className="op-body" role="alert">
            {error}
            <button onClick={() => refresh((n) => n + 1)}>Retry</button>
          </div>
        ) : !result ? (
          <Empty message="Loading…" />
        ) : count ? (
          <>
            <div className="table-scroll">
              {result.kind === "orders" ? (
                <OrderTable orders={result.records.slice(start, end)} />
              ) : result.kind === "customers" ? (
                <CustomerTable customers={result.records.slice(start, end)} />
              ) : (
                <InboxTable
                  records={result.records.slice(start, end)}
                  messages={tab === "Messages"}
                />
              )}
            </div>
            <Pagination
              page={page}
              pageSize={pageSize}
              total={count}
              onChange={setPage}
            />
          </>
        ) : (
          <Empty message={"No " + titles[tab] + " found."} />
        )}
      </section>
    </>
  );
}

export default function Operations({ tab }: { tab: Tab }) {
  const { id } = useParams();
  return id ? <OrderPage key={id} id={id} /> : <Directory tab={tab} />;
}
