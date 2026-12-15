import { useState } from "react";
import { Link } from "react-router-dom";
import { Boxes, Copy, Images, Trash2 } from "lucide-react";
import { prepareMedia } from "../upload";
import { client } from "./data";
import { Dialog } from "./ui";
import {
  entities,
  entityLabels,
  type CatalogRow,
  type Entity,
  type References,
} from "./catalogData";
import "./catalog-editor.css";

type EditorProps = {
  table: Entity;
  record: CatalogRow;
  refs: References;
  onClose: () => void;
  onSaved: (message: string) => void;
  refresh: () => void;
};

const flags = ["published", "featured", "new_arrival", "visible"];
const integers = ["position", "stock", "low_stock", "usage_limit"];
const numeric = [...integers, "price", "sale_price", "fee", "value", "minimum"];
const multiline = ["description", "body", "care", "size_guide"];
const requiredFields =
  "id title slug name sku color size stock url path code fee value".split(" ");
const wideFields = "description body product_id url cover material sku".split(
  " ",
);
const labels: Record<string, string> = {
  id: "Page ID",
  sku: "SKU",
  category_id: "Category",
  product_id: "Product",
  collection_id: "Collection",
  low_stock: "Low stock threshold",
  price: "Price (EGP)",
  sale_price: "Sale price (EGP)",
  fee: "Fee (EGP)",
  minimum: "Minimum order (EGP)",
  expires_at: "Expires at (local time)",
  url: "Media URL",
  cover: "Cover URL",
};

function fieldLabel(field: string, table: Entity) {
  if (field === "kind")
    return table === "discount_codes" ? "Discount type" : "Media view";
  return (
    labels[field] ||
    (field[0].toUpperCase() + field.slice(1)).replaceAll("_", " ")
  );
}

function localDateTime(timestamp: string) {
  const date = new Date(timestamp);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 19);
}

function serialize(fields: string[], form: CatalogRow, original?: CatalogRow) {
  const values: CatalogRow = {};
  for (const field of fields) {
    let value = form[field];
    if (original && value === original[field]) continue;
    // Leave seconds, fractional seconds and ambiguous DST times intact on unrelated edits.
    if (
      field === "expires_at" &&
      original?.expires_at &&
      localDateTime(original.expires_at) === value
    )
      continue;
    if (flags.includes(field)) value = !!value;
    if (value === undefined) continue;
    if (numeric.includes(field))
      value = value === "" || value == null ? null : Number(value);
    if (field.endsWith("_id") && !value) value = null;
    if (field === "expires_at")
      value = value ? new Date(value).toISOString() : null;
    values[field] = value;
  }
  return values;
}

export default function CatalogEditor({
  table,
  record,
  refs,
  onClose,
  onSaved,
  refresh,
}: EditorProps) {
  const fields = entities[table].split(" ");
  const label = entityLabels[table];
  const [editing, setEditing] = useState(!!record.id);
  const [form, setForm] = useState<CatalogRow>(() =>
    record.expires_at
      ? { ...record, expires_at: localDateTime(record.expires_at) }
      : record,
  );
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const set = (field: string, value: unknown) =>
    setForm((previous) => ({ ...previous, [field]: value }));

  async function run(action: string, task: () => Promise<void>) {
    if (busy) return;
    setBusy(action);
    setError("");
    setNotice("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy("");
    }
  }

  async function save(remove = false) {
    const target = client.from(table);
    if (editing) {
      const values = serialize(fields, form, record);
      if (!remove && !Object.keys(values).length) return onClose();
      let query = (remove ? target.delete() : target.update(values)).eq(
        "id",
        record.id,
      );
      // Compare in the write itself so a checkout cannot race a browser-side check.
      if (table === "product_variants") {
        query = record.updated_at
          ? query.eq("updated_at", record.updated_at)
          : query.eq("stock", record.stock);
      }
      const result = await query.select("id");
      if (result.error) throw new Error(result.error.message);
      if (!result.data.length) {
        refresh();
        throw new Error(
          "This record changed or is no longer available. Close and reopen it to see the latest values.",
        );
      }
    } else {
      const result = await target.insert(serialize(fields, form));
      if (result.error) throw new Error(result.error.message);
    }
    onSaved(remove ? "Record deleted." : "Changes saved.");
  }

  async function upload(files: File[]) {
    if (files.length > 1 && !form.product_id)
      throw new Error("Choose a product first.");
    let attached = 0;
    try {
      for (const original of files) {
        const file = await prepareMedia(original);
        const bucket = file.type.startsWith("video/")
          ? "product-videos"
          : table === "collections"
            ? "collection-images"
            : "product-images";
        const storage = client.storage.from(bucket);
        const path =
          crypto.randomUUID() + "-" + file.name.replace(/[^a-z0-9.]/gi, "");
        const result = await storage.upload(path, file);
        if (result.error) throw new Error(result.error.message);
        const url = storage.getPublicUrl(path).data.publicUrl;
        if (files.length === 1) {
          set(table === "collections" ? "cover" : "url", url);
          setNotice("Uploaded. Save to attach the file.");
          return;
        }
        const insert = await client.from("product_images").insert({
          product_id: form.product_id,
          kind: path,
          url,
        });
        if (insert.error) throw new Error(insert.error.message);
        attached++;
      }
    } finally {
      if (attached) {
        setNotice(`${attached} of ${files.length} files attached.`);
        refresh();
      }
    }
  }

  function duplicate() {
    setEditing(false);
    setForm({
      ...form,
      slug: form.slug ? form.slug + "-copy" : undefined,
      id: table === "content_pages" ? form.id + "-copy" : undefined,
      published: false,
    });
    setError("");
    setNotice(
      table === "products"
        ? "Product details copied. Variants and media stay with the original."
        : "Review the copy before saving.",
    );
  }

  function control(field: string) {
    const choices = refs[field];
    const value = form[field] ?? "";
    const change = (next: string) =>
      set(field, field === "code" ? next.toUpperCase() : next);
    if (flags.includes(field))
      return (
        <input
          name={field}
          type="checkbox"
          checked={!!value}
          onChange={(e) => set(field, e.target.checked)}
        />
      );
    if (choices)
      return (
        <select
          name={field}
          value={value}
          required={field !== "category_id"}
          onChange={(e) => change(e.target.value)}
        >
          <option value="">
            {field === "category_id" ? "No category" : "Choose…"}
          </option>
          {choices.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choice.slug || choice.name}
            </option>
          ))}
        </select>
      );
    if (field === "kind" && table === "discount_codes")
      return (
        <select
          name={field}
          value={value}
          required
          onChange={(e) => change(e.target.value)}
        >
          <option value="">Choose…</option>
          <option value="fixed">Fixed amount (EGP)</option>
          <option value="percent">Percentage</option>
          <option value="shipping">Free shipping</option>
        </select>
      );
    if (multiline.includes(field))
      return (
        <textarea
          name={field}
          rows={field === "body" ? 8 : 3}
          value={value}
          onChange={(e) => change(e.target.value)}
        />
      );
    const type = numeric.includes(field)
      ? "number"
      : field === "expires_at"
        ? "datetime-local"
        : "text";
    return (
      <input
        name={field}
        type={type}
        value={value}
        onChange={(e) => change(e.target.value)}
        step={
          integers.includes(field) ? 1 : type === "text" ? undefined : "any"
        }
        placeholder={field === "kind" ? "front, back, side…" : undefined}
        required={
          requiredFields.includes(field) ||
          (field === "price" && !!form.published)
        }
      />
    );
  }

  return (
    <Dialog
      title={`${editing ? "Edit" : "New"} ${label}`}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form
        className="catalog-editor"
        onSubmit={(e) => {
          e.preventDefault();
          run("Saving…", () => save());
        }}
      >
        {editing && table === "products" && !busy && (
          <div className="editor-links">
            <Link
              className="button"
              to={`/admin/inventory?product=${record.id}`}
            >
              <Boxes size={16} />
              Inventory
            </Link>
            <Link className="button" to={`/admin/media?product=${record.id}`}>
              <Images size={16} />
              Media
            </Link>
          </div>
        )}
        <fieldset disabled={!!busy}>
          <div className="formGrid">
            {fields
              .filter((field) => !flags.includes(field))
              .map((field) => (
                <label
                  key={field}
                  className={
                    wideFields.includes(field) || fields.length === 1
                      ? "editor-wide"
                      : ""
                  }
                >
                  {fieldLabel(field, table)}
                  {control(field)}
                </label>
              ))}
          </div>
          {fields.some((field) => flags.includes(field)) && (
            <div className="editor-options">
              {fields
                .filter((field) => flags.includes(field))
                .map((field) => (
                  <label key={field}>
                    {control(field)}
                    {fieldLabel(field, table)}
                  </label>
                ))}
            </div>
          )}
          {["product_images", "collections"].includes(table) && (
            <label className="editor-upload">
              Upload media
              <input
                type="file"
                multiple={table === "product_images" && !!form.product_id}
                accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = "";
                  if (files.length) run("Uploading…", () => upload(files));
                }}
              />
              {table === "product_images" && form.product_id && (
                <small className="muted">
                  Selecting multiple files attaches them immediately as separate
                  records.
                </small>
              )}
            </label>
          )}
          {(notice || busy) && <p role="status">{busy || notice}</p>}
          {error && <p role="alert">{error}</p>}
          <div className="editor-actions">
            {editing && (
              <>
                <button type="button" onClick={duplicate}>
                  <Copy size={15} />
                  {fields.includes("published")
                    ? "Duplicate as draft"
                    : "Duplicate"}
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    if (confirm(`Delete this ${label}?`))
                      run("Deleting…", () => save(true));
                  }}
                >
                  <Trash2 size={15} />
                  Delete
                </button>
              </>
            )}
            <button type="button" className="plain" onClick={onClose}>
              Cancel
            </button>
            <button className="primary" type="submit">
              Save
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
