import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarDays,
  ShoppingBag,
  Users,
  Wallet,
  Receipt,
  Plus,
} from "lucide-react";
import { inventory, sales, type Inventory } from "./overviewData";
import {
  lastDays,
  priorRange,
  summarize,
  trend,
  topItems,
  type Period,
  type Sale,
} from "./analytics";
import { Metric, SalesChart } from "./Charts";
import { PageTitle, formatMoney, formatDate, StatusBadge, Empty } from "./ui";

export default function Overview() {
  const [days, setDays] = useState(30);
  const range = lastDays(days);
  const [period, setPeriod] = useState<Period>("Daily");
  const [orders, setOrders] = useState<Sale[]>([]);
  const [previous, setPrevious] = useState<Sale[]>([]);
  const [stock, setStock] = useState<Inventory>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    const range = lastDays(days);
    setLoading(true);
    setError("");
    Promise.all([sales(range), sales(priorRange(range)), inventory()])
      .then(([current, prior, items]) => {
        if (live) {
          setOrders(current);
          setPrevious(prior);
          setStock(items);
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [days, retry]);
  const current = summarize(orders),
    prior = summarize(previous);
  const graph = trend(orders, range, period),
    priorGraph = trend(previous, priorRange(range), period);
  const ranks = topItems(orders, stock?.productByVariant ?? new Map());
  return (
    <>
      <PageTitle
        title="Overview"
        actions={
          <Link className="button primary" to="/admin/products?new=1">
            <Plus size={15} />
            Add product
          </Link>
        }
      />
      <div className="range-tools">
        <CalendarDays size={16} />
        <select
          aria-label="Reporting period"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="60">Last 60 days</option>
        </select>
        <span className="overview-note">
          {formatDate(range.from)} – {formatDate(range.through)} · Compared with
          previous period · UTC
        </span>
      </div>
      {error ? (
        <div className="panel">
          <Empty message={error} />
          <button onClick={() => setRetry((n) => n + 1)}>Retry</button>
        </div>
      ) : loading ? (
        <Empty message="Loading store performance…" />
      ) : (
        <>
          <div className="metric-grid">
            <Metric
              icon={Wallet}
              title="Verified revenue"
              value={current.revenue}
              prior={prior.revenue}
              values={graph.map((g) => g.revenue)}
              amount
            />
            <Metric
              icon={ShoppingBag}
              title="Total orders"
              value={current.orders}
              prior={prior.orders}
              values={graph.map((g) => g.orders)}
            />
            <Metric
              icon={Receipt}
              title="Average order value"
              value={current.average}
              prior={prior.average}
              values={graph.map((g) => g.average)}
              amount
            />
            <Metric
              icon={Users}
              title="Customers"
              value={current.customers}
              prior={prior.customers}
              values={graph.map((g) => g.customers)}
            />
          </div>
          <div className="overview-columns">
            <div className="overview-stack">
              <SalesChart
                current={graph}
                previous={priorGraph}
                period={period}
                setPeriod={setPeriod}
                total={current.sales}
              />
              <section className="panel">
                <div className="panel-head">
                  <h2>Recent orders</h2>
                  <Link to="/admin/orders" className="muted">
                    View all <ArrowUpRight size={13} />
                  </Link>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Status</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 5).map((o) => (
                        <tr key={o.id}>
                          <td>
                            <Link to={"/admin/orders/" + o.id}>
                              #{o.id.slice(0, 8).toUpperCase()}
                            </Link>
                            <small
                              className="muted"
                              style={{ display: "block", fontSize: 10 }}
                            >
                              {formatDate(o.created_at)}
                            </small>
                          </td>
                          <td>{o.customer}</td>
                          <td>
                            <StatusBadge status={o.status} />
                          </td>
                          <td>{formatMoney(o.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!orders.length && (
                  <Empty message="Orders will appear here after your first sale." />
                )}
              </section>
            </div>
            <div className="overview-stack">
              <section className="panel">
                <div className="panel-head">
                  <h2>Order activity</h2>
                  <ShoppingBag size={16} />
                </div>
                <div className="quick-stats">
                  {["Pending", "Delivered", "Cancelled", "Returned"].map(
                    (status) => (
                      <Link key={status} to={"/admin/orders?status=" + status}>
                        <strong>
                          {orders.filter((o) => o.status === status).length}
                        </strong>
                        <span>{status}</span>
                      </Link>
                    ),
                  )}
                </div>
                <div className="overview-alert">
                  <span>Confirmed sales</span>
                  <strong>{current.confirmed}</strong>
                </div>
              </section>
              <section className="panel">
                <div className="panel-head">
                  <h2>Top products</h2>
                  <Link
                    to="/admin/products"
                    aria-label="View products"
                    className="muted"
                  >
                    <ArrowUpRight size={16} />
                  </Link>
                </div>
                {ranks.products.slice(0, 4).map((p) => (
                  <Link
                    to="/admin/products"
                    key={p.id}
                    className="product-rank"
                  >
                    <img alt="" src={stock?.thumbnails.get(p.id)} />
                    <span>
                      <strong>{stock?.names.get(p.id) || p.label}</strong>
                      <small>{p.qty} sold</small>
                    </span>
                    <span>{formatMoney(p.amount)}</span>
                  </Link>
                ))}
                {!ranks.products.length && (
                  <Empty message="Your best sellers will appear here." />
                )}
              </section>
              <section className="panel">
                <div className="panel-head">
                  <h2>Inventory alerts</h2>
                  <Link to="/admin/inventory?filter=low" className="muted">
                    View inventory
                  </Link>
                </div>
                {stock?.alerts.slice(0, 3).map((v) => (
                  <Link
                    key={v.id}
                    to={"/admin/inventory?product=" + v.product_id}
                    className="overview-alert"
                  >
                    <span>
                      {stock.names.get(v.product_id)}
                      <small>
                        {v.color} / {v.size}
                      </small>
                    </span>
                    <StatusBadge
                      status={v.stock ? v.stock + " left" : "Out of stock"}
                    />
                  </Link>
                ))}
                {!stock?.alerts.length && (
                  <Empty message="All inventory is above its stock threshold." />
                )}
              </section>
            </div>
          </div>
          <p className="overview-note">
            Verified revenue includes verified payments on confirmed,
            processing, shipped and delivered orders. Sales and average order
            value include all orders in those statuses. Customer counts group
            delivery phone numbers. Inventory alerts show current stock.
          </p>
          <details className="panel" style={{ padding: 18 }}>
            <summary>Best-selling variants</summary>
            {ranks.best.map(([label, qty]) => (
              <div className="overview-alert" key={label}>
                <span>{label}</span>
                <strong>{qty} sold</strong>
              </div>
            ))}
          </details>
        </>
      )}
    </>
  );
}
