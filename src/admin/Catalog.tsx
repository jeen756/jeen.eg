import { useEffect, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FileVideo, Image as ImageIcon, Pencil, Plus } from "lucide-react";
import {
  Badge,
  Empty,
  formatDate,
  formatMoney,
  PageTitle,
  Pagination,
  SearchField,
} from "./ui";
import {
  entityLabels,
  pageTitles,
  loadCatalog,
  stockStatus,
  type CatalogRow,
  type CatalogData,
  type Entity,
} from "./catalogData";
import CatalogEditor from "./CatalogEditor";
import "./catalog.css";

export { entities } from "./catalogData";

const pageSize = 10;
const productFilters = { all: "All", published: "Published", draft: "Draft" };
const inventoryFilters = {
  all: "All",
  in: "In stock",
  low: "Low stock",
  out: "Out of stock",
};

function Thumbnail({ src, video }: { src?: string; video?: boolean }) {
  const movie = video || /\.(webm|mp4)(\?|$)/i.test(src ?? "");
  return (
    <span className="catalog-thumb">
      {movie ? (
        <FileVideo size={18} />
      ) : src ? (
        <img src={src} loading="lazy" alt="" />
      ) : (
        <ImageIcon size={18} />
      )}
    </span>
  );
}

type Column = {
  title: string;
  value: (row: CatalogRow) => ReactNode;
  compact?: boolean;
};

function columnsFor(
  table: Entity,
  data: CatalogData,
  edit: (row: CatalogRow) => void,
): Column[] {
  const { names, thumbnails, stock } = data;
  function nameCell(
    row: CatalogRow,
    label: string,
    detail?: ReactNode,
    thumb?: ReactNode,
  ) {
    return (
      <button className="plain catalog-name" onClick={() => edit(row)}>
        {thumb}
        <span>
          {label}
          {detail && <small className="muted">{detail}</small>}
        </span>
      </button>
    );
  }
  const position = {
    title: "Position",
    value: (r: CatalogRow) => r.position ?? "—",
  };
  const visibility = {
    title: "Visibility",
    value: (r: CatalogRow) => (
      <Badge tone={r.visible ? "success" : "neutral"}>
        {r.visible ? "Visible" : "Hidden"}
      </Badge>
    ),
  };
  const publication = {
    title: "Status",
    value: (r: CatalogRow) => (
      <Badge tone={r.published ? "success" : "neutral"}>
        {r.published ? "Published" : "Draft"}
      </Badge>
    ),
  };
  const productName = (row: CatalogRow) =>
    names.get(row.product_id) ?? "No product";

  switch (table) {
    case "products":
      return [
        {
          title: "Product",
          value: (r) =>
            nameCell(
              r,
              r.name,
              r.slug,
              <Thumbnail src={thumbnails.get(r.id)} />,
            ),
        },
        publication,
        {
          title: "Inventory",
          value: (r) => {
            const summary = stock.get(r.id);
            return (
              <Link
                className="catalog-link"
                to={"/admin/inventory?product=" + r.id}
              >
                {summary ? (
                  <>
                    {summary.quantity} in stock
                    <small className="muted">
                      {summary.count}{" "}
                      {summary.count === 1 ? "variant" : "variants"}
                    </small>
                  </>
                ) : (
                  "Add variants"
                )}
              </Link>
            );
          },
        },
        {
          title: "Category",
          compact: true,
          value: (r) => names.get(r.category_id) ?? "—",
        },
        {
          title: "Price",
          value: (r) =>
            r.price == null ? (
              "—"
            ) : (
              <>
                {formatMoney(r.sale_price ?? r.price)}
                {r.sale_price != null && (
                  <small className="muted">
                    <s>{formatMoney(r.price)}</s>
                  </small>
                )}
              </>
            ),
        },
      ];
    case "product_variants":
      return [
        {
          title: "Product",
          value: (r) =>
            nameCell(
              r,
              productName(r),
              r.sku,
              <Thumbnail src={thumbnails.get(r.product_id)} />,
            ),
        },
        { title: "Variant", value: (r) => [r.color, r.size].join(" · ") },
        {
          title: "Stock level",
          value: (r) => {
            const state = stockStatus(r);
            return (
              <Badge
                tone={
                  state === "out"
                    ? "danger"
                    : state === "low"
                      ? "warning"
                      : "success"
                }
              >
                {inventoryFilters[state]}
              </Badge>
            );
          },
        },
        { title: "On hand", value: (r) => <strong>{r.stock}</strong> },
        { title: "Low at", compact: true, value: (r) => r.low_stock ?? "—" },
      ];
    case "product_images":
      return [
        {
          title: "Product",
          value: (r) =>
            nameCell(
              r,
              productName(r),
              undefined,
              <Thumbnail src={r.url} video={r.kind === "video"} />,
            ),
        },
        { title: "Media type", value: (r) => r.kind },
        position,
      ];
    case "collections":
      return [
        {
          title: "Collection",
          value: (r) =>
            nameCell(r, r.name, undefined, <Thumbnail src={r.cover} />),
        },
        visibility,
        position,
      ];
    case "collection_products":
      return [
        { title: "Product", value: (r) => nameCell(r, productName(r)) },
        {
          title: "Collection",
          value: (r) => names.get(r.collection_id) ?? "—",
        },
      ];
    case "categories":
      return [
        { title: "Category", value: (r) => nameCell(r, r.name) },
        {
          title: "Updated",
          value: (r) => (r.updated_at ? formatDate(r.updated_at) : "—"),
        },
      ];
    case "discount_codes":
      return [
        { title: "Code", value: (r) => nameCell(r, r.code) },
        {
          title: "Discount",
          value: (r) =>
            r.kind === "shipping"
              ? "Free shipping"
              : r.kind === "percent"
                ? r.value + "%"
                : formatMoney(r.value),
        },
        {
          title: "Minimum",
          compact: true,
          value: (r) => formatMoney(r.minimum ?? 0),
        },
        {
          title: "Uses allowed",
          compact: true,
          value: (r) => r.usage_limit ?? "Unlimited",
        },
        {
          title: "Expires",
          value: (r) => (r.expires_at ? formatDate(r.expires_at) : "Never"),
        },
      ];
    case "shipping_zones":
      return [
        { title: "Zone", value: (r) => nameCell(r, r.name) },
        { title: "Delivery fee", value: (r) => formatMoney(r.fee) },
      ];
    case "homepage_sections":
      return [
        { title: "Section", value: (r) => nameCell(r, r.name) },
        visibility,
        position,
      ];
    case "navigation_links":
      return [
        { title: "Link", value: (r) => nameCell(r, r.name, r.path) },
        position,
      ];
    case "content_pages":
      return [
        { title: "Page", value: (r) => nameCell(r, r.title, "/pages/" + r.id) },
        publication,
      ];
  }
}

type Props = { table: string; refresh: () => void };

export default function Catalog({ table, refresh }: Props) {
  return <CatalogList key={table} table={table as Entity} refresh={refresh} />;
}

function CatalogList({
  table,
  refresh,
}: {
  table: Entity;
  refresh: () => void;
}) {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<CatalogData>();
  const [revision, reload] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selection, select] = useState<CatalogRow | null>(null);
  const isProducts = table === "products";
  const isInventory = table === "product_variants";
  const filters = isProducts
    ? productFilters
    : isInventory
      ? inventoryFilters
      : undefined;
  const filter = params.get("filter") || "all";
  const reference = isProducts ? "category" : "product";
  const refKey = reference + "_id";
  const options = data?.refs[refKey];
  const selectedId = options ? params.get(reference) : null;
  const record =
    selection ??
    (params.get("new") === "1"
      ? selectedId
        ? { [refKey]: selectedId }
        : {}
      : null);

  useEffect(() => {
    let cancelled = false;
    setError("");
    loadCatalog(table)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [table, revision]);

  function updateParam(key: string, value: string) {
    setPage(1);
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }
  function close() {
    select(null);
    if (params.has("new")) updateParam("new", "");
  }
  function refreshRecords() {
    reload((r) => r + 1);
    refresh();
  }
  function saved(message: string) {
    setMessage(message);
    close();
    refreshRecords();
  }

  const search = query.trim().toLowerCase();
  const matched =
    data?.records.filter((r) => {
      if (selectedId && r[refKey] !== selectedId) return false;
      if (!search) return true;
      return [
        ...Object.values(r),
        data.names.get(r.category_id),
        data.names.get(r.collection_id),
        data.names.get(r.product_id),
        ...(data.stock.get(r.id)?.keywords ?? []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search);
    }) ?? [];
  const status = (r: CatalogRow) =>
    isProducts ? (r.published ? "published" : "draft") : stockStatus(r);
  const results =
    filters && filter !== "all" && Object.hasOwn(filters, filter)
      ? matched.filter((r) => status(r) === filter)
      : matched;
  const index = Math.min(
    page,
    Math.max(1, Math.ceil(results.length / pageSize)),
  );
  const columns = data ? columnsFor(table, data, select) : [];

  return (
    <div className="catalog">
      <PageTitle
        title={pageTitles[table]}
        actions={
          <button
            className="primary"
            disabled={!data}
            onClick={() => updateParam("new", "1")}
          >
            <Plus size={16} /> Add {entityLabels[table]}
          </button>
        }
      />
      {error && (
        <p role="alert">
          {error} <button onClick={() => reload((r) => r + 1)}>Retry</button>
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {!data && !error && (
        <p role="status">Loading {pageTitles[table].toLowerCase()}…</p>
      )}
      {data && (
        <>
          <section className="panel">
            {filters && (
              <div className="catalog-tabs">
                {Object.entries(filters).map(([key, label]) => (
                  <button
                    key={key}
                    className="plain"
                    aria-pressed={filter === key}
                    onClick={() =>
                      updateParam("filter", key === "all" ? "" : key)
                    }
                  >
                    {label}{" "}
                    <span>
                      {key === "all"
                        ? matched.length
                        : matched.filter((r) => status(r) === key).length}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <div className="toolbar">
              <SearchField
                value={query}
                placeholder={
                  isInventory
                    ? "Search by product, SKU, color or size"
                    : "Search " + pageTitles[table].toLowerCase()
                }
                onChange={(value) => {
                  setQuery(value);
                  setPage(1);
                }}
              />
              {options && (
                <select
                  className="catalog-select"
                  value={selectedId ?? ""}
                  aria-label={"Filter by " + reference}
                  onChange={(e) => updateParam(reference, e.target.value)}
                >
                  <option value="">
                    {isProducts ? "All categories" : "All products"}
                  </option>
                  {options.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {results.length === 0 ? (
              <Empty
                message={
                  data.records.length
                    ? "No matching records"
                    : "No " + pageTitles[table].toLowerCase() + " yet"
                }
              />
            ) : (
              <div className="table-scroll">
                <table aria-label={pageTitles[table]}>
                  <thead>
                    <tr>
                      {columns.map((col) => (
                        <th
                          key={col.title}
                          className={col.compact ? "catalog-extra" : ""}
                          scope="col"
                        >
                          {col.title}
                        </th>
                      ))}
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {results
                      .slice((index - 1) * pageSize, index * pageSize)
                      .map((row) => (
                        <tr key={row.id}>
                          {columns.map((col) => (
                            <td
                              key={col.title}
                              data-column={col.title}
                              className={col.compact ? "catalog-extra" : ""}
                            >
                              {col.value(row)}
                            </td>
                          ))}
                          <td className="catalog-edit">
                            <button
                              className="plain"
                              aria-label={
                                "Edit " +
                                (row.name ||
                                  row.sku ||
                                  row.code ||
                                  row.kind ||
                                  row.title ||
                                  entityLabels[table])
                              }
                              onClick={() => select(row)}
                            >
                              <Pencil size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              page={index}
              pageSize={pageSize}
              total={results.length}
              onChange={setPage}
            />
          </section>
          {record && (
            <CatalogEditor
              table={table}
              record={record}
              refs={data.refs}
              onClose={close}
              onSaved={saved}
              refresh={refreshRecords}
            />
          )}
        </>
      )}
    </div>
  );
}
