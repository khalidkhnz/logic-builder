"use client";

import { useDrag } from "../hooks/dragdrop";
import { useBuilder } from "../state/store";

interface PaletteItem {
  label: string;
  description: string;
  payload: "condition" | "group:AND" | "group:OR" | "group:NOT";
  accent: string;
  icon: string;
}

const PALETTE: PaletteItem[] = [
  {
    label: "Condition",
    description: "field · op · value",
    payload: "condition",
    accent: "from-zinc-700/40 to-zinc-600/20 ring-zinc-400/30",
    icon: "≡",
  },
  {
    label: "AND group",
    description: "all must match",
    payload: "group:AND",
    accent: "from-sky-500/20 to-sky-500/5 ring-sky-400/40",
    icon: "∧",
  },
  {
    label: "OR group",
    description: "any may match",
    payload: "group:OR",
    accent: "from-emerald-500/20 to-emerald-500/5 ring-emerald-400/40",
    icon: "∨",
  },
  {
    label: "NOT group",
    description: "negate child(ren)",
    payload: "group:NOT",
    accent: "from-rose-500/20 to-rose-500/5 ring-rose-400/40",
    icon: "¬",
  },
];

export function Toolbar() {
  const drag = useDrag();
  const { canUndo, canRedo, undo, redo, reset } = useBuilder();

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col gap-4 border-r border-white/5 bg-zinc-950/60 p-4 backdrop-blur">
      <div>
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
          Palette
        </h2>
        <p className="mt-1 text-xs text-zinc-500">
          Drag onto a group, or click <kbd className="rounded bg-white/10 px-1">+</kbd> on any group.
        </p>
      </div>

      <ul className="flex flex-col gap-2">
        {PALETTE.map((item) => (
          <li key={item.payload}>
            <button
              type="button"
              draggable
              onDragStart={(e) => {
                drag.setCurrent({ kind: "new", payload: item.payload });
                e.dataTransfer.effectAllowed = "copy";
                e.dataTransfer.setData("text/plain", item.payload);
              }}
              onDragEnd={() => drag.setCurrent(null)}
              className={`group flex w-full items-center gap-3 rounded-xl bg-gradient-to-br ${item.accent} px-3 py-2.5 text-left ring-1 transition hover:brightness-110 active:scale-[0.99]`}
            >
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-black/40 font-mono text-lg text-zinc-100">
                {item.icon}
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-medium text-zinc-50">{item.label}</span>
                <span className="text-[11px] text-zinc-400">{item.description}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-auto flex flex-col gap-2 border-t border-white/5 pt-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            className="rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-xs text-zinc-200 transition hover:bg-white/10 disabled:opacity-40"
          >
            ↶ Undo
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            className="rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-xs text-zinc-200 transition hover:bg-white/10 disabled:opacity-40"
          >
            ↷ Redo
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            if (confirm("Reset the expression to the default tree?")) reset();
          }}
          className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-xs text-rose-200 transition hover:bg-rose-500/20"
        >
          Reset
        </button>
      </div>
    </aside>
  );
}
