import type { FieldSchema, Schema, ValueType } from "./types";

export type Record_ = Record<string, unknown>;

const MAX_OPTIONS = 25;

export function parseTabular(text: string): Record_[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    return parseJsonArray(trimmed);
  }
  return parseCsv(trimmed);
}

function parseJsonArray(text: string): Record_[] {
  const parsed: unknown = JSON.parse(text);
  if (Array.isArray(parsed)) {
    return parsed.filter((r): r is Record_ => r !== null && typeof r === "object" && !Array.isArray(r));
  }
  if (parsed && typeof parsed === "object") {
    return [parsed as Record_];
  }
  throw new Error("JSON must be an array of objects (or a single object).");
}

function parseCsv(text: string): Record_[] {
  const rows = splitCsvRows(text);
  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((row) => {
    const out: Record_ = {};
    headers.forEach((h, i) => {
      const raw = row[i] ?? "";
      out[h] = coerceScalar(raw);
    });
    return out;
  });
}

function splitCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ",") {
      cur.push(cell);
      cell = "";
      continue;
    }
    if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      cur.push(cell);
      cell = "";
      if (cur.some((c) => c.length > 0)) rows.push(cur);
      cur = [];
      continue;
    }
    cell += ch;
  }
  cur.push(cell);
  if (cur.some((c) => c.length > 0)) rows.push(cur);
  return rows;
}

function coerceScalar(raw: string): string | number | boolean | null {
  const t = raw.trim();
  if (t === "") return "";
  if (t === "null") return null;
  if (t === "true") return true;
  if (t === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(t)) {
    const n = Number(t);
    if (Number.isFinite(n)) return n;
  }
  return t;
}

export function inferSchema(records: Record_[]): Schema {
  if (records.length === 0) return [];
  const acc = new Map<string, { types: Set<ValueType>; values: Set<string | number | boolean>; nonNull: number }>();

  for (const rec of records) {
    for (const key of Object.keys(rec)) {
      const v = rec[key];
      if (v === undefined || v === null) {
        if (!acc.has(key)) acc.set(key, { types: new Set(), values: new Set(), nonNull: 0 });
        continue;
      }
      const slot = acc.get(key) ?? { types: new Set<ValueType>(), values: new Set<string | number | boolean>(), nonNull: 0 };
      const t = pickType(v);
      slot.types.add(t);
      slot.nonNull += 1;
      if ((typeof v === "string" || typeof v === "number" || typeof v === "boolean") && slot.values.size <= MAX_OPTIONS) {
        slot.values.add(v);
      }
      acc.set(key, slot);
    }
  }

  const schema: Schema = [];
  for (const [name, info] of acc) {
    const type = resolveType(info.types);
    const field: FieldSchema = { name, type };
    if (
      (type === "string" || type === "number") &&
      info.values.size > 0 &&
      info.values.size <= MAX_OPTIONS
    ) {
      const opts = Array.from(info.values)
        .filter((v) => typeof v === type)
        .sort((a, b) => {
          if (typeof a === "number" && typeof b === "number") return a - b;
          return String(a).localeCompare(String(b));
        }) as Array<string | number>;
      if (opts.length > 1) field.options = opts;
    }
    schema.push(field);
  }
  return schema;
}

function pickType(v: unknown): ValueType {
  if (typeof v === "number") return "number";
  if (typeof v === "boolean") return "boolean";
  return "string";
}

function resolveType(types: Set<ValueType>): ValueType {
  if (types.size === 0) return "string";
  if (types.size === 1) return types.values().next().value as ValueType;
  if (types.has("number") && !types.has("string")) return "number";
  return "string";
}

export const SAMPLE_DATASET: Record_[] = [
  { id: 1, name: "Alice", age: 28, country: "US", role: "ADMIN", isAdmin: true, score: 92 },
  { id: 2, name: "Bob", age: 17, country: "US", role: "USER", isAdmin: false, score: 71 },
  { id: 3, name: "Chen", age: 34, country: "SG", role: "USER", isAdmin: false, score: 85 },
  { id: 4, name: "Dara", age: 45, country: "UK", role: "ADMIN", isAdmin: true, score: 64 },
  { id: 5, name: "Eli", age: 22, country: "DE", role: "GUEST", isAdmin: false, score: 50 },
  { id: 6, name: "Fei", age: 30, country: "US", role: "USER", isAdmin: false, score: 88 },
];
