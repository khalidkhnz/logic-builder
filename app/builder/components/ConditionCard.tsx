"use client";

import { useMemo } from "react";
import { defaultValueFor } from "../core/helpers";
import {
  COLLECTION_OPERATORS,
  NO_VALUE_OPERATORS,
  RANGE_OPERATORS,
  operatorsForType,
  type ConditionNode,
  type ConditionOperator,
  type ValueType,
} from "../core/types";
import { useDrag } from "../hooks/dragdrop";
import { useBuilder } from "../state/store";

interface Props {
  node: ConditionNode;
  hasError?: boolean;
}

export function ConditionCard({ node, hasError }: Props) {
  const { state, updateCondition, remove, duplicate, select } = useBuilder();
  const drag = useDrag();
  const schema = state.schema;
  const isSelected = state.selectedId === node.id;

  const fieldDef = useMemo(
    () => schema.find((f) => f.name === node.field),
    [schema, node.field],
  );

  const ops = useMemo(() => operatorsForType(node.valueType), [node.valueType]);

  const isNoValue = NO_VALUE_OPERATORS.includes(node.operator);
  const isRange = RANGE_OPERATORS.includes(node.operator);
  const isCollection = COLLECTION_OPERATORS.includes(node.operator);

  function handleFieldChange(name: string) {
    const def = schema.find((f) => f.name === name);
    const valueType: ValueType = def?.type ?? node.valueType;
    const next: Partial<ConditionNode> = { field: name, valueType };
    if (valueType !== node.valueType) {
      next.value = defaultValueFor(valueType);
      const allowed = operatorsForType(valueType);
      if (!allowed.includes(node.operator)) next.operator = "==";
    }
    updateCondition(node.id, next);
  }

  function handleOperatorChange(op: ConditionOperator) {
    const next: Partial<ConditionNode> = { operator: op };
    if (NO_VALUE_OPERATORS.includes(op)) next.value = null;
    else if (RANGE_OPERATORS.includes(op)) next.value = [0, 0];
    else if (COLLECTION_OPERATORS.includes(op)) {
      if (!Array.isArray(node.value)) next.value = [];
    } else if (Array.isArray(node.value) || node.value === null) {
      next.value = defaultValueFor(node.valueType);
    }
    updateCondition(node.id, next);
  }

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        select(node.id);
      }}
      draggable
      onDragStart={(e) => {
        e.stopPropagation();
        drag.setCurrent({ kind: "existing", nodeId: node.id });
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", node.id);
      }}
      onDragEnd={() => drag.setCurrent(null)}
      className={`group relative flex flex-wrap items-center gap-2 rounded-lg border bg-zinc-900/70 px-3 py-2 shadow-sm transition ${
        hasError
          ? "border-rose-500/60 ring-1 ring-rose-500/40"
          : isSelected
            ? "border-sky-400/60 ring-1 ring-sky-400/40"
            : "border-white/10 hover:border-white/20"
      }`}
    >
      <span
        className="cursor-grab select-none text-zinc-500 hover:text-zinc-300 active:cursor-grabbing"
        title="Drag"
      >
        ⠿
      </span>

      <FieldSelector
        value={node.field}
        onChange={handleFieldChange}
        schema={state.schema}
      />

      <select
        value={node.operator}
        onChange={(e) => handleOperatorChange(e.target.value as ConditionOperator)}
        className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs font-mono text-zinc-100 outline-none transition hover:border-white/20 focus:border-sky-400/60"
      >
        {ops.map((op) => (
          <option key={op} value={op} className="bg-zinc-900">
            {op}
          </option>
        ))}
      </select>

      {!isNoValue && (
        <ValueEditor
          node={node}
          isRange={isRange}
          isCollection={isCollection}
          fieldOptions={fieldDef?.options}
          onChange={(v) => updateCondition(node.id, { value: v })}
        />
      )}

      <select
        value={node.valueType}
        onChange={(e) =>
          updateCondition(node.id, {
            valueType: e.target.value as ValueType,
            value: defaultValueFor(e.target.value as ValueType),
          })
        }
        className="ml-1 rounded-md border border-white/5 bg-transparent px-1.5 py-1 text-[10px] uppercase tracking-wider text-zinc-500 outline-none transition hover:border-white/15"
        title="Value type"
      >
        <option value="string" className="bg-zinc-900">
          str
        </option>
        <option value="number" className="bg-zinc-900">
          num
        </option>
        <option value="boolean" className="bg-zinc-900">
          bool
        </option>
      </select>

      <div className="ml-auto flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
        <IconBtn title="Duplicate" onClick={() => duplicate(node.id)}>
          ⎘
        </IconBtn>
        <IconBtn title="Delete" onClick={() => remove(node.id)} danger>
          ✕
        </IconBtn>
      </div>
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  title,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`grid h-6 w-6 place-items-center rounded text-xs transition ${
        danger
          ? "text-rose-300 hover:bg-rose-500/15"
          : "text-zinc-300 hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}

function FieldSelector({
  value,
  onChange,
  schema,
}: {
  value: string;
  onChange: (v: string) => void;
  schema: import("../core/types").Schema;
}) {
  const inSchema = schema.some((f) => f.name === value);
  return (
    <div className="flex items-center">
      {schema.length > 0 ? (
        <select
          value={inSchema ? value : "__custom__"}
          onChange={(e) => {
            if (e.target.value === "__custom__") return;
            onChange(e.target.value);
          }}
          className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs font-medium text-zinc-100 outline-none transition hover:border-white/20 focus:border-sky-400/60"
        >
          {!inSchema && (
            <option value="__custom__" className="bg-zinc-900">
              {value || "(custom)"}
            </option>
          )}
          {schema.map((f) => (
            <option key={f.name} value={f.name} className="bg-zinc-900">
              {f.label ?? f.name}
            </option>
          ))}
        </select>
      ) : null}
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="field"
        className="ml-1 w-28 rounded-md border border-transparent bg-transparent px-2 py-1 text-xs text-zinc-300 outline-none transition focus:border-white/20 focus:bg-white/5"
      />
    </div>
  );
}

function ValueEditor({
  node,
  isRange,
  isCollection,
  fieldOptions,
  onChange,
}: {
  node: ConditionNode;
  isRange: boolean;
  isCollection: boolean;
  fieldOptions?: Array<string | number>;
  onChange: (v: ConditionNode["value"]) => void;
}) {
  if (isRange) {
    const arr = Array.isArray(node.value) ? node.value : [0, 0];
    return (
      <div className="flex items-center gap-1">
        <NumberInput
          value={Number(arr[0])}
          onChange={(n) => onChange([n, Number(arr[1])])}
        />
        <span className="text-zinc-500">…</span>
        <NumberInput
          value={Number(arr[1])}
          onChange={(n) => onChange([Number(arr[0]), n])}
        />
      </div>
    );
  }

  if (isCollection) {
    const arr = Array.isArray(node.value) ? node.value : [];
    return (
      <input
        value={arr.join(", ")}
        onChange={(e) => {
          const parts = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
          const coerced =
            node.valueType === "number"
              ? parts.map((p) => Number(p)).filter((n) => !Number.isNaN(n))
              : parts;
          onChange(coerced);
        }}
        placeholder="a, b, c"
        className="w-44 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-zinc-100 outline-none transition focus:border-sky-400/60"
      />
    );
  }

  if (node.valueType === "boolean") {
    return (
      <select
        value={String(node.value)}
        onChange={(e) => onChange(e.target.value === "true")}
        className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-zinc-100 outline-none focus:border-sky-400/60"
      >
        <option value="true" className="bg-zinc-900">
          true
        </option>
        <option value="false" className="bg-zinc-900">
          false
        </option>
      </select>
    );
  }

  if (node.valueType === "number") {
    return (
      <NumberInput value={Number(node.value ?? 0)} onChange={(n) => onChange(n)} />
    );
  }

  if (fieldOptions && fieldOptions.length) {
    return (
      <select
        value={String(node.value ?? "")}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-zinc-100 outline-none focus:border-sky-400/60"
      >
        <option value="" className="bg-zinc-900">
          (choose)
        </option>
        {fieldOptions.map((o) => (
          <option key={String(o)} value={String(o)} className="bg-zinc-900">
            {String(o)}
          </option>
        ))}
      </select>
    );
  }

  return (
    <input
      value={String(node.value ?? "")}
      onChange={(e) => onChange(e.target.value)}
      placeholder="value"
      className="w-40 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-zinc-100 outline-none transition focus:border-sky-400/60"
    />
  );
}

function NumberInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <input
      type="number"
      value={Number.isFinite(value) ? value : 0}
      onChange={(e) => {
        const n = Number(e.target.value);
        onChange(Number.isFinite(n) ? n : 0);
      }}
      className="w-20 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-zinc-100 outline-none transition focus:border-sky-400/60"
    />
  );
}
