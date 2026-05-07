"use client";

import { useMemo } from "react";
import { countNodes } from "../core/helpers";
import { validate } from "../core/validator";
import { useBuilder } from "../state/store";
import { GroupCard } from "./GroupCard";

export function Canvas() {
  const { state } = useBuilder();
  const validation = useMemo(
    () => validate(state.tree, state.schema),
    [state.tree, state.schema],
  );
  const errorIds = useMemo(
    () =>
      new Set(
        validation.issues.filter((i) => i.level === "error").map((i) => i.nodeId),
      ),
    [validation],
  );
  const total = countNodes(state.tree);

  return (
    <section className="flex h-full flex-1 flex-col overflow-hidden bg-zinc-950">
      <div className="flex items-center gap-3 border-b border-white/5 bg-zinc-950/70 px-6 py-3">
        <h1 className="text-sm font-medium text-zinc-100">Builder</h1>
        <span className="text-[11px] text-zinc-500">
          {total} {total === 1 ? "node" : "nodes"}
        </span>
        <span className="ml-auto flex items-center gap-2 text-[11px]">
          <span
            className={`inline-flex h-2 w-2 rounded-full ${
              validation.valid ? "bg-emerald-400" : "bg-rose-400"
            }`}
          />
          <span className={validation.valid ? "text-emerald-300" : "text-rose-300"}>
            {validation.valid ? "Valid" : "Has errors"}
          </span>
          {validation.issues.length > 0 && (
            <span className="text-zinc-500">
              · {validation.issues.length} issue{validation.issues.length === 1 ? "" : "s"}
            </span>
          )}
        </span>
      </div>

      <div className="flex-1 overflow-auto px-6 py-6">
        <GroupCard
          node={state.tree}
          depth={0}
          parentId={null}
          errorIds={errorIds}
        />

        {validation.issues.length > 0 && (
          <ul className="mt-4 flex flex-col gap-1.5">
            {validation.issues.map((i, idx) => (
              <li
                key={idx}
                className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs ${
                  i.level === "error"
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-200"
                }`}
              >
                <span className="font-mono text-[10px] uppercase">{i.level}</span>
                <span>{i.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
