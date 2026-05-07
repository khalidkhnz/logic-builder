"use client";

import { useMemo, useState } from "react";
import {
  SAMPLE_DATASET,
  inferSchema,
  parseTabular,
  type Record_,
} from "../core/dataset";
import { generateExpression, generatePretty, humanReadable } from "../core/engine";
import { evaluate } from "../core/evaluator";
import { deserialize, serialize } from "../core/serializer";
import { useBuilder } from "../state/store";

type Tab = "expression" | "json" | "evaluate" | "dataset" | "schema";

export function SidePanel() {
  const [tab, setTab] = useState<Tab>("expression");

  return (
    <aside className="flex h-full w-[440px] shrink-0 flex-col border-l border-white/5 bg-zinc-950/60 backdrop-blur">
      <nav className="flex border-b border-white/5">
        {(
          [
            ["expression", "Expression"],
            ["json", "JSON"],
            ["dataset", "Dataset"],
            ["evaluate", "Evaluate"],
            ["schema", "Schema"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 px-3 py-2.5 text-xs font-medium transition ${
              tab === key
                ? "bg-white/5 text-zinc-100"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="flex-1 overflow-auto p-4">
        {tab === "expression" && <ExpressionTab />}
        {tab === "json" && <JsonTab />}
        {tab === "dataset" && <DatasetTab />}
        {tab === "evaluate" && <EvaluateTab />}
        {tab === "schema" && <SchemaTab />}
      </div>
    </aside>
  );
}

function ExpressionTab() {
  const { state } = useBuilder();
  const oneLiner = useMemo(() => generateExpression(state.tree), [state.tree]);
  const pretty = useMemo(() => generatePretty(state.tree), [state.tree]);
  const human = useMemo(() => humanReadable(state.tree), [state.tree]);

  return (
    <div className="flex flex-col gap-4">
      <Block title="Human readable">
        <p className="rounded-md border border-white/5 bg-black/40 p-3 text-sm leading-relaxed text-zinc-200">
          {human}
        </p>
      </Block>
      <Block title="One-line expression" copy={oneLiner}>
        <pre className="overflow-x-auto rounded-md border border-white/5 bg-black/40 p-3 font-mono text-[12px] text-zinc-200">
          {oneLiner}
        </pre>
      </Block>
      <Block title="Formatted" copy={pretty}>
        <pre className="overflow-x-auto rounded-md border border-white/5 bg-black/40 p-3 font-mono text-[12px] leading-relaxed text-zinc-200">
          {pretty}
        </pre>
      </Block>
    </div>
  );
}

function JsonTab() {
  const { state, replaceTree } = useBuilder();
  const json = useMemo(() => serialize(state.tree), [state.tree]);
  const [draft, setDraft] = useState<string>(json);
  const [error, setError] = useState<string | null>(null);

  function importJson() {
    try {
      const parsed = deserialize(draft);
      if (parsed.type !== "group") {
        throw new Error("Root must be a group node.");
      }
      replaceTree(parsed);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid JSON");
    }
  }

  function downloadJson() {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "expression.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-4">
      <Block title="Live JSON" copy={json}>
        <pre className="max-h-72 overflow-auto rounded-md border border-white/5 bg-black/40 p-3 font-mono text-[11px] text-zinc-200">
          {json}
        </pre>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={downloadJson}
            className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-100 transition hover:bg-white/10"
          >
            Download .json
          </button>
        </div>
      </Block>

      <Block title="Import / replace">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
          className="h-44 w-full resize-y rounded-md border border-white/10 bg-black/40 p-3 font-mono text-[11px] text-zinc-200 outline-none focus:border-sky-400/60"
        />
        {error && <p className="mt-1 text-xs text-rose-300">{error}</p>}
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={importJson}
            className="rounded-md border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-xs text-sky-100 transition hover:bg-sky-500/25"
          >
            Import
          </button>
          <button
            type="button"
            onClick={() => setDraft(json)}
            className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-100 transition hover:bg-white/10"
          >
            Reset draft
          </button>
        </div>
      </Block>
    </div>
  );
}

const SAMPLE_RECORD = {
  age: 25,
  country: "US",
  role: "ADMIN",
  isAdmin: true,
  score: 80,
  email: "test@example.com",
};

type EvalMode = "single" | "dataset";

function EvaluateTab() {
  const { state } = useBuilder();
  const [mode, setMode] = useState<EvalMode>(state.dataset.length > 0 ? "dataset" : "single");
  const [data, setData] = useState<string>("");

  const single = useMemo(() => {
    if (!data.trim()) return { result: null, error: null as string | null };
    try {
      const parsed = JSON.parse(data) as Record<string, unknown>;
      return { result: evaluate(state.tree, parsed), error: null as string | null };
    } catch (e) {
      return {
        result: null,
        error: e instanceof Error ? e.message : "Invalid JSON",
      };
    }
  }, [state.tree, data]);

  const datasetResult = useMemo(() => {
    if (state.dataset.length === 0) return null;
    const evaluated = state.dataset.map((row, idx) => ({
      idx,
      row,
      result: evaluate(state.tree, row).result,
    }));
    const matches = evaluated.filter((r) => r.result).length;
    return { evaluated, matches, total: evaluated.length };
  }, [state.tree, state.dataset]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 rounded-md border border-white/5 bg-black/30 p-1 text-xs">
        <button
          type="button"
          onClick={() => setMode("single")}
          className={`flex-1 rounded px-2 py-1 transition ${
            mode === "single" ? "bg-white/10 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          Single record
        </button>
        <button
          type="button"
          onClick={() => setMode("dataset")}
          className={`flex-1 rounded px-2 py-1 transition ${
            mode === "dataset" ? "bg-white/10 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          Imported dataset
          {state.dataset.length > 0 && (
            <span className="ml-1 text-[10px] text-zinc-400">({state.dataset.length})</span>
          )}
        </button>
      </div>

      {mode === "single" ? (
        <SingleEvaluate data={data} setData={setData} single={single} />
      ) : (
        <DatasetEvaluate result={datasetResult} hasDataset={state.dataset.length > 0} />
      )}
    </div>
  );
}

function SingleEvaluate({
  data,
  setData,
  single,
}: {
  data: string;
  setData: (s: string) => void;
  single: { result: ReturnType<typeof evaluate> | null; error: string | null };
}) {
  return (
    <>
      <Block title="Test data (JSON)">
        <div className="mb-2 flex gap-2">
          <button
            type="button"
            onClick={() => setData(JSON.stringify(SAMPLE_RECORD, null, 2))}
            className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-100 transition hover:bg-white/10"
          >
            Load sample
          </button>
          <button
            type="button"
            onClick={() => setData("")}
            className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-100 transition hover:bg-white/10"
          >
            Clear
          </button>
        </div>
        <textarea
          value={data}
          onChange={(e) => setData(e.target.value)}
          spellCheck={false}
          placeholder='{ "age": 25, "country": "US" }'
          className="h-48 w-full resize-y rounded-md border border-white/10 bg-black/40 p-3 font-mono text-[11px] text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-sky-400/60"
        />
        {single.error && <p className="mt-1 text-xs text-rose-300">{single.error}</p>}
      </Block>

      <Block title="Result">
        {single.result ? (
          <div className="flex items-center gap-3 rounded-md border border-white/5 bg-black/40 p-3">
            <span
              className={`grid h-10 w-10 place-items-center rounded-full text-sm font-bold ${
                single.result.result
                  ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
                  : "bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40"
              }`}
            >
              {single.result.result ? "✓" : "✕"}
            </span>
            <div className="flex flex-col">
              <span className="text-sm font-medium text-zinc-100">
                {single.result.result ? "MATCHES" : "DOES NOT MATCH"}
              </span>
              <span className="text-[11px] text-zinc-500">
                {single.result.trace.length} step
                {single.result.trace.length === 1 ? "" : "s"} evaluated
              </span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-zinc-500">Provide valid JSON above.</p>
        )}
      </Block>

      {single.result && (
        <Block title="Trace">
          <ul className="flex flex-col gap-1">
            {single.result.trace.map((t, i) => (
              <li
                key={i}
                className="flex items-start gap-2 rounded border border-white/5 bg-black/30 px-2 py-1.5 font-mono text-[11px]"
              >
                <span
                  className={
                    t.result ? "shrink-0 text-emerald-300" : "shrink-0 text-rose-300"
                  }
                >
                  {t.result ? "✓" : "✕"}
                </span>
                <span className="text-zinc-300">{t.reason}</span>
              </li>
            ))}
          </ul>
        </Block>
      )}
    </>
  );
}

function DatasetEvaluate({
  result,
  hasDataset,
}: {
  result: {
    evaluated: { idx: number; row: Record_; result: boolean }[];
    matches: number;
    total: number;
  } | null;
  hasDataset: boolean;
}) {
  const [filter, setFilter] = useState<"all" | "match" | "miss">("all");

  if (!hasDataset || !result) {
    return (
      <p className="rounded-md border border-dashed border-white/10 px-4 py-6 text-center text-xs text-zinc-500">
        Import a list in the <span className="text-zinc-300">Dataset</span> tab to evaluate against it.
      </p>
    );
  }

  const rows = result.evaluated.filter((r) =>
    filter === "all" ? true : filter === "match" ? r.result : !r.result,
  );
  const columns = Array.from(
    new Set(result.evaluated.flatMap((r) => Object.keys(r.row))),
  );

  return (
    <>
      <Block title="Match summary">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="Total" value={result.total} tone="zinc" />
          <Stat label="Match" value={result.matches} tone="emerald" />
          <Stat label="No match" value={result.total - result.matches} tone="rose" />
        </div>
      </Block>

      <Block title="Filter">
        <div className="flex gap-1 text-xs">
          {(["all", "match", "miss"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`rounded-md border px-2 py-1 transition ${
                filter === k
                  ? "border-sky-400/40 bg-sky-500/15 text-sky-100"
                  : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {k === "all" ? "All" : k === "match" ? "Matches" : "Non-matches"}
            </button>
          ))}
        </div>
      </Block>

      <Block title={`Records (${rows.length})`}>
        <div className="overflow-auto rounded-md border border-white/5 bg-black/40">
          <table className="w-full border-collapse text-[11px]">
            <thead className="bg-white/5 text-[10px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="sticky left-0 bg-white/5 px-2 py-1.5 text-left">✓</th>
                {columns.map((c) => (
                  <th key={c} className="px-2 py-1.5 text-left font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.idx}
                  className={`border-t border-white/5 ${
                    r.result ? "" : "opacity-60"
                  }`}
                >
                  <td className="sticky left-0 bg-black/40 px-2 py-1.5">
                    <span
                      className={
                        r.result
                          ? "rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-200"
                          : "rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-200"
                      }
                    >
                      {r.result ? "✓" : "✕"}
                    </span>
                  </td>
                  {columns.map((c) => (
                    <td key={c} className="px-2 py-1.5 font-mono text-zinc-200">
                      {formatCell(r.row[c])}
                    </td>
                  ))}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="px-2 py-4 text-center text-zinc-500"
                  >
                    No records.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Block>
    </>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "zinc" | "emerald" | "rose";
}) {
  const map = {
    zinc: "border-white/5 bg-white/5 text-zinc-100",
    emerald: "border-emerald-400/30 bg-emerald-500/10 text-emerald-100",
    rose: "border-rose-400/30 bg-rose-500/10 text-rose-100",
  } as const;
  return (
    <div className={`rounded-md border px-3 py-2 ${map[tone]}`}>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      <div className="text-[10px] uppercase tracking-wider opacity-70">{label}</div>
    </div>
  );
}

function formatCell(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function DatasetTab() {
  const { state, setDataset } = useBuilder();
  const [draft, setDraft] = useState<string>(() =>
    state.dataset.length > 0 ? JSON.stringify(state.dataset, null, 2) : "",
  );
  const [error, setError] = useState<string | null>(null);
  const [autoSchema, setAutoSchema] = useState(true);

  const previewSchema = useMemo(() => {
    if (!draft.trim()) return { ok: true as const, records: [], schema: [] };
    try {
      const records = parseTabular(draft);
      return { ok: true as const, records, schema: inferSchema(records) };
    } catch (e) {
      return {
        ok: false as const,
        message: e instanceof Error ? e.message : "Could not parse",
      };
    }
  }, [draft]);

  function apply() {
    if (!previewSchema.ok) {
      setError(previewSchema.message);
      return;
    }
    setError(null);
    setDataset(
      previewSchema.records,
      autoSchema ? previewSchema.schema : undefined,
    );
  }

  function loadSample() {
    setDraft(JSON.stringify(SAMPLE_DATASET, null, 2));
    setError(null);
  }

  function onFileUpload(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      setDraft(text);
    };
    reader.readAsText(file);
  }

  return (
    <div className="flex flex-col gap-4">
      <Block title="Import a list">
        <p className="text-[11px] text-zinc-500">
          Paste a JSON array of objects, or a CSV. Field options shown in conditions
          will auto-populate from the values found.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <label className="cursor-pointer rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-100 transition hover:bg-white/10">
            Upload .json / .csv
            <input
              type="file"
              accept=".json,.csv,application/json,text/csv,text/plain"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFileUpload(f);
              }}
            />
          </label>
          <button
            type="button"
            onClick={loadSample}
            className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-100 transition hover:bg-white/10"
          >
            Load sample
          </button>
          <label className="ml-auto flex items-center gap-1.5 text-[11px] text-zinc-400">
            <input
              type="checkbox"
              checked={autoSchema}
              onChange={(e) => setAutoSchema(e.target.checked)}
              className="accent-sky-400"
            />
            Auto-update schema
          </label>
        </div>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
          placeholder='[{ "age": 25, "country": "US" }, ...]'
          className="mt-2 h-56 w-full resize-y rounded-md border border-white/10 bg-black/40 p-3 font-mono text-[11px] text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-sky-400/60"
        />
        {error && <p className="mt-1 text-xs text-rose-300">{error}</p>}
        {!previewSchema.ok && (
          <p className="mt-1 text-xs text-rose-300">{previewSchema.message}</p>
        )}
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={apply}
            disabled={!previewSchema.ok || previewSchema.records.length === 0}
            className="rounded-md border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-xs text-sky-100 transition hover:bg-sky-500/25 disabled:opacity-40"
          >
            Apply dataset
          </button>
          <button
            type="button"
            onClick={() => {
              setDataset([]);
              setDraft("[]");
            }}
            className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-100 transition hover:bg-white/10"
          >
            Clear
          </button>
        </div>
      </Block>

      {previewSchema.ok && (
        <Block title={`Inferred schema (${previewSchema.schema.length} fields)`}>
          {previewSchema.schema.length === 0 ? (
            <p className="text-xs text-zinc-500">No fields detected.</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {previewSchema.schema.map((f) => (
                <li
                  key={f.name}
                  className="flex flex-wrap items-center gap-2 rounded border border-white/5 bg-black/30 px-3 py-1.5 text-xs"
                >
                  <span className="font-mono text-zinc-100">{f.name}</span>
                  <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
                    {f.type}
                  </span>
                  {f.options && f.options.length > 0 && (
                    <span className="flex flex-wrap items-center gap-1 text-[10px] text-zinc-400">
                      <span className="opacity-70">options:</span>
                      {f.options.slice(0, 8).map((o) => (
                        <span
                          key={String(o)}
                          className="rounded bg-sky-500/10 px-1.5 py-0.5 font-mono text-sky-200 ring-1 ring-sky-400/20"
                        >
                          {String(o)}
                        </span>
                      ))}
                      {f.options.length > 8 && (
                        <span>+{f.options.length - 8} more</span>
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Block>
      )}

      {state.dataset.length > 0 && (
        <Block title={`Active dataset (${state.dataset.length} rows)`}>
          <p className="text-[11px] text-zinc-500">
            Switch to <span className="text-zinc-300">Evaluate → Imported dataset</span> to see which rows match.
          </p>
        </Block>
      )}
    </div>
  );
}

function SchemaTab() {
  const { state, setSchema } = useBuilder();
  const [draft, setDraft] = useState<string>(
    JSON.stringify(state.schema, null, 2),
  );
  const [error, setError] = useState<string | null>(null);

  function save() {
    try {
      const parsed = JSON.parse(draft);
      if (!Array.isArray(parsed)) throw new Error("Schema must be an array.");
      for (const f of parsed) {
        if (typeof f.name !== "string") throw new Error("Each field needs a name.");
        if (!["string", "number", "boolean"].includes(f.type)) {
          throw new Error(`Invalid type for ${f.name}: ${String(f.type)}`);
        }
      }
      setSchema(parsed);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid schema");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Block title="Field schema">
        <p className="text-[11px] text-zinc-500">
          Define the fields available to conditions. Each entry needs <code>name</code> and <code>type</code> (string | number | boolean), with optional <code>options</code>.
        </p>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
          className="mt-2 h-72 w-full resize-y rounded-md border border-white/10 bg-black/40 p-3 font-mono text-[11px] text-zinc-200 outline-none focus:border-sky-400/60"
        />
        {error && <p className="mt-1 text-xs text-rose-300">{error}</p>}
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={save}
            className="rounded-md border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-xs text-sky-100 transition hover:bg-sky-500/25"
          >
            Save schema
          </button>
          <button
            type="button"
            onClick={() => setDraft(JSON.stringify(state.schema, null, 2))}
            className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-100 transition hover:bg-white/10"
          >
            Reset draft
          </button>
        </div>
      </Block>

      <Block title="Current fields">
        <ul className="flex flex-col gap-1">
          {state.schema.map((f) => (
            <li
              key={f.name}
              className="flex items-center justify-between rounded border border-white/5 bg-black/30 px-3 py-1.5 text-xs"
            >
              <span className="font-mono text-zinc-200">{f.name}</span>
              <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                {f.type}
              </span>
            </li>
          ))}
        </ul>
      </Block>
    </div>
  );
}

function Block({
  title,
  children,
  copy,
}: {
  title: string;
  children: React.ReactNode;
  copy?: string;
}) {
  return (
    <section className="flex flex-col gap-2">
      <header className="flex items-center justify-between">
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
          {title}
        </h3>
        {copy && (
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(copy)}
            className="rounded border border-white/5 bg-white/5 px-2 py-0.5 text-[10px] text-zinc-300 transition hover:bg-white/10"
          >
            Copy
          </button>
        )}
      </header>
      {children}
    </section>
  );
}
