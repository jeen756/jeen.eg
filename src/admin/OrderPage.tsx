import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ExternalLink, Printer } from "lucide-react";
import { client } from "./data";
import { Badge, PageTitle, StatusBadge, formatDate, formatMoney } from "./ui";
import {
  detailColumns,
  nextStatuses,
  paymentLabel,
  type Delivery,
  type OrderDetail,
} from "./orderData";

export function DeliveryDetails({ delivery }: { delivery: Delivery }) {
  return (
    <dl className="op-address">
      {Object.entries(delivery).map(([key, value]) =>
        value ? (
          <div key={key}>
            <dt>{key.replaceAll("_", " ")}</dt>
            <dd>{String(value)}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}

function OrderForm({
  order,
  reload,
}: {
  order: OrderDetail;
  reload: () => void;
}) {
  const [status, setStatus] = useState(order.status);
  const [paid, setPaid] = useState(!!order.payments?.verified);
  const [shipment, setShipment] = useState(order.shipment ?? "");
  const [notes, setNotes] = useState(order.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [receiptError, setReceiptError] = useState(false);
  const payment = order.payments;
  const history = [...order.order_status_history].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );
  const restock =
    order.status !== status && ["Cancelled", "Returned"].includes(status);

  async function viewReceipt() {
    if (!payment?.proof) return;
    setReceiptError(false);
    const { data, error } = await client.storage
      .from("payment-proofs")
      .createSignedUrl(payment.proof, 60);
    if (error || !data) setReceiptError(true);
    else window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (
      restock &&
      !window.confirm(
        "Mark this order as " +
          status +
          " and return its items to inventory? This status is final.",
      )
    )
      return;
    setSaving(true);
    setError("");
    try {
      const result = await client.rpc("manage_order", {
        oid: order.id,
        new_status: status,
        paid,
        note: notes,
        shipment_info: shipment,
      });
      if (result.error) setError(result.error.message);
      else reload();
    } catch {
      setError(
        "Could not save this order. Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageTitle
        title={"Order #" + order.id.slice(0, 8).toUpperCase()}
        actions={
          <button onClick={() => window.print()}>
            <Printer size={16} />
            Print
          </button>
        }
      />
      <div className="op-order-meta">
        <StatusBadge status={order.status} />
        <span>{formatDate(order.created_at)}</span>
        <span className="muted">{order.id}</span>
      </div>
      <div className="op-order-layout">
        <div>
          <section className="panel">
            <div className="panel-head">
              <h2>Order items</h2>
            </div>
            {order.order_items.map((item) => (
              <div className="op-pair op-line" key={item.id}>
                <div>
                  <strong>{item.description}</strong>
                  <div className="muted">
                    {formatMoney(item.price)} × {item.qty}
                  </div>
                </div>
                <strong>{formatMoney(item.price * item.qty)}</strong>
              </div>
            ))}
            <div className="op-body">
              <div className="op-pair">
                <span>Subtotal</span>
                {formatMoney(order.subtotal)}
              </div>
              <div className="op-pair">
                <span>Shipping</span>
                {formatMoney(order.shipping)}
              </div>
              <div className="op-pair">
                <span>Discount</span>
                {formatMoney(-order.discount || 0)}
              </div>
              <div className="op-pair op-total">
                <span>Total</span>
                {formatMoney(order.total)}
              </div>
            </div>
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Payment</h2>
              <Badge tone={payment?.verified ? "success" : "warning"}>
                {payment?.verified ? "Verified" : "Unverified"}
              </Badge>
            </div>
            <div className="op-body">
              <strong>{paymentLabel(payment?.method)}</strong>
              {payment?.reference && <div>Reference · {payment.reference}</div>}
              {payment?.proof && (
                <button type="button" onClick={viewReceipt}>
                  <ExternalLink size={15} />
                  View private receipt
                </button>
              )}
              {receiptError && (
                <p role="alert">Receipt unavailable. Please try again.</p>
              )}
            </div>
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Status history</h2>
            </div>
            <ol className="op-body">
              {history.map((item) => (
                <li key={item.id} className="op-pair">
                  <StatusBadge status={item.status} />
                  <time className="muted" dateTime={item.created_at}>
                    {formatDate(item.created_at)} ·{" "}
                    {new Date(item.created_at).toISOString().slice(11, 16)} UTC
                  </time>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <div>
          <form className="panel" onSubmit={save}>
            <div className="panel-head">
              <h2>Manage order</h2>
            </div>
            <fieldset className="op-body" disabled={saving}>
              <label>
                Status
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as OrderDetail["status"])
                  }
                >
                  {nextStatuses(order.status).map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              {restock && (
                <p>This change will restock the items and close the order.</p>
              )}
              <label className="op-check">
                <input
                  type="checkbox"
                  checked={paid}
                  onChange={(e) => setPaid(e.target.checked)}
                />
                Verified payment
              </label>
              <label>
                Shipment
                <input
                  value={shipment}
                  onChange={(e) => setShipment(e.target.value)}
                />
              </label>
              <label>
                Notes
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
              {error && <div role="alert">{error}</div>}
              <button type="submit" className="primary">
                {saving ? "Saving…" : "Save order"}
              </button>
            </fieldset>
          </form>
          <div className="op-print">
            {order.shipment && <p>Shipment · {order.shipment}</p>}
            {order.notes && <p>Notes · {order.notes}</p>}
          </div>
          <section className="panel">
            <div className="panel-head">
              <h2>Customer & delivery</h2>
            </div>
            <div className="op-body">
              <DeliveryDetails delivery={order.delivery} />
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

export default function OrderPage({ id }: { id: string }) {
  const [order, setOrder] = useState<OrderDetail>();
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let live = true;
    setOrder(undefined);
    setError(false);
    client
      .from("orders")
      .select(detailColumns)
      .eq("id", id)
      .single()
      .overrideTypes<OrderDetail, { merge: false }>()
      .then(({ data, error }) => {
        if (!live) return;
        if (error || !data) setError(true);
        else setOrder(data);
      });
    return () => {
      live = false;
    };
  }, [id, revision]);

  return (
    <div className="op-detail">
      <Link to="/admin/orders" className="op-back">
        <ArrowLeft size={16} />
        Orders
      </Link>
      {saved && <div role="status">Order updated.</div>}
      {error ? (
        <div className="panel op-body" role="alert">
          Could not load this order. Check the order ID or try again.
          <button onClick={() => setRevision((n) => n + 1)}>Retry</button>
        </div>
      ) : order ? (
        <OrderForm
          key={revision}
          order={order}
          reload={() => {
            setSaved(true);
            setRevision((n) => n + 1);
          }}
        />
      ) : (
        <p role="status">Loading order…</p>
      )}
    </div>
  );
}
