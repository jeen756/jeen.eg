import { db } from "../store";

// Only mounted after the authenticated owner's role has been checked.
export const client = db!;

export async function rows<T = any>(
  table: string,
  columns = "*",
): Promise<T[]> {
  const all: T[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await client
      .from(table)
      .select(columns)
      .order("id")
      .range(offset, offset + 499);
    if (error) throw Error(error.message);
    all.push(...(data as T[]));
    if (data.length < 500) return all;
  }
}

export function csv(
  records: Record<string, unknown>[],
  filename = "jeen-export.csv",
) {
  const keys = Object.keys(records[0] || {});
  const cell = (v: unknown) => {
    const value =
      typeof v === "object" && v !== null ? JSON.stringify(v) : String(v ?? "");
    return (
      '"' + value.replace(/^(\s*[=+@-])/, "'$1").replaceAll('"', '""') + '"'
    );
  };
  const contents = [keys, ...records.map((r) => keys.map((k) => r[k]))]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", contents], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
