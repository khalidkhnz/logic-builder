"use client";

import { useMemo, useState } from "react";
import { isGroup, makeCondition, makeGroup } from "../core/helpers";
import type { GroupNode, GroupOperator, NodeId } from "../core/types";
import { useDrag } from "../hooks/dragdrop";
import { useBuilder } from "../state/store";
import { ConditionCard } from "./ConditionCard";

interface Props {
  node: GroupNode;
  depth: number;
  parentId: NodeId | null;
  errorIds: Set<string>;
}

const OPERATOR_STYLES: Record<
  GroupOperator,
  { ring: string; chip: string; bg: string; bar: string }
> = {
  AND: {
    ring: "ring-sky-400/30",
    chip: "bg-sky-500/15 text-sky-200 ring-sky-400/40",
    bg: "from-sky-500/[0.04] to-transparent",
    bar: "bg-sky-400/40",
  },
  OR: {
    ring: "ring-emerald-400/30",
    chip: "bg-emerald-500/15 text-emerald-200 ring-emerald-400/40",
    bg: "from-emerald-500/[0.04] to-transparent",
    bar: "bg-emerald-400/40",
  },
  NOT: {
    ring: "ring-rose-400/30",
    chip: "bg-rose-500/15 text-rose-200 ring-rose-400/40",
    bg: "from-rose-500/[0.04] to-transparent",
    bar: "bg-rose-400/40",
  },
};

export function GroupCard({ node, depth, parentId, errorIds }: Props) {
  const { state, addCondition, addGroup, setGroupOperator, toggleCollapse, remove, duplicate, move, select } = useBuilder();
  const drag = useDrag();
  const styles = OPERATOR_STYLES[node.operator];
  const isRoot = parentId === null;
  const isSelected = state.selectedId === node.id;

  const dispatchAdd = useDispatchAdd(node.id);

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        select(node.id);
      }}
      draggable={!isRoot}
      onDragStart={(e) => {
        if (isRoot) return;
        e.stopPropagation();
        drag.setCurrent({ kind: "existing", nodeId: node.id });
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", node.id);
      }}
      onDragEnd={() => drag.setCurrent(null)}
      className={`group/box relative rounded-2xl bg-gradient-to-br ${styles.bg} ring-1 ${styles.ring} ${
        isSelected ? "shadow-[0_0_0_2px_rgba(56,189,248,0.35)]" : ""
      }`}
    >
      <div className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-full ${styles.bar}`} />

      <header className="flex items-center gap-2 px-4 pt-3 pb-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleCollapse(node.id);
          }}
          className="grid h-5 w-5 place-items-center rounded text-xs text-zinc-400 transition hover:bg-white/5 hover:text-zinc-200"
          title={node.collapsed ? "Expand" : "Collapse"}
        >
          {node.collapsed ? "▸" : "▾"}
        </button>

        <select
          value={node.operator}
          onChange={(e) => setGroupOperator(node.id, e.target.value as GroupOperator)}
          onClick={(e) => e.stopPropagation()}
          className={`rounded-md px-2 py-0.5 text-xs font-semibold tracking-wider ring-1 outline-none ${styles.chip}`}
        >
          <option value="AND" className="bg-zinc-900 text-sky-200">AND</option>
          <option value="OR" className="bg-zinc-900 text-emerald-200">OR</option>
          <option value="NOT" className="bg-zinc-900 text-rose-200">NOT</option>
        </select>

        <span className="text-[10px] uppercase tracking-widest text-zinc-500">
          {node.children.length} {node.children.length === 1 ? "child" : "children"}
        </span>

        <div className="ml-auto flex items-center gap-1">
          <ToolBtn title="Add condition" onClick={() => addCondition(node.id)}>
            + ≡
          </ToolBtn>
          <ToolBtn title="Add AND group" onClick={() => addGroup(node.id, "AND")}>
            + ∧
          </ToolBtn>
          <ToolBtn title="Add OR group" onClick={() => addGroup(node.id, "OR")}>
            + ∨
          </ToolBtn>
          <ToolBtn title="Add NOT group" onClick={() => addGroup(node.id, "NOT")}>
            + ¬
          </ToolBtn>
          {!isRoot && (
            <>
              <span className="mx-1 h-4 w-px bg-white/10" />
              <ToolBtn title="Duplicate" onClick={() => duplicate(node.id)}>
                ⎘
              </ToolBtn>
              <ToolBtn title="Delete" onClick={() => remove(node.id)} danger>
                ✕
              </ToolBtn>
            </>
          )}
        </div>
      </header>

      {!node.collapsed && (
        <div className="flex flex-col gap-2 px-4 pb-3">
          <DropZone
            onDrop={(payload) => dispatchAdd(payload, 0)}
            onMoveExisting={(id) => move(id, node.id, 0)}
            disableForId={node.id}
          />
          {node.children.map((child, idx) => (
            <div key={child.id} className="flex flex-col gap-2">
              {isGroup(child) ? (
                <GroupCard
                  node={child}
                  depth={depth + 1}
                  parentId={node.id}
                  errorIds={errorIds}
                />
              ) : (
                <ConditionCard node={child} hasError={errorIds.has(child.id)} />
              )}
              <DropZone
                onDrop={(payload) => dispatchAdd(payload, idx + 1)}
                onMoveExisting={(id) => move(id, node.id, idx + 1)}
                disableForId={node.id}
              />
            </div>
          ))}
          {node.children.length === 0 && (
            <p className="rounded-md border border-dashed border-white/10 px-3 py-3 text-center text-xs text-zinc-500">
              Drop a node here, or use the <span className="font-mono text-zinc-300">+</span> buttons above.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function useDispatchAdd(parentId: NodeId) {
  const { state, replaceTree, dispatch } = useBuilder();
  return useMemo(() => {
    return (payload: "condition" | "group:AND" | "group:OR" | "group:NOT", index: number) => {
      void state;
      void replaceTree;
      const node =
        payload === "condition"
          ? makeCondition()
          : payload === "group:AND"
            ? makeGroup("AND")
            : payload === "group:OR"
              ? makeGroup("OR")
              : makeGroup("NOT");
      dispatch({ type: "ADD_NODE", parentId, node, index });
    };
  }, [parentId, dispatch, replaceTree, state]);
}

function ToolBtn({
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
      className={`grid h-7 min-w-[28px] place-items-center rounded-md border border-white/5 bg-white/5 px-1.5 font-mono text-xs transition hover:bg-white/10 ${
        danger ? "text-rose-300 hover:border-rose-500/30" : "text-zinc-200"
      }`}
    >
      {children}
    </button>
  );
}

interface DropZoneProps {
  onDrop: (payload: "condition" | "group:AND" | "group:OR" | "group:NOT") => void;
  onMoveExisting: (id: string) => void;
  disableForId: string;
}

function DropZone({ onDrop, onMoveExisting, disableForId }: DropZoneProps) {
  const drag = useDrag();
  const [hover, setHover] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        if (!drag.current) return;
        if (drag.current.kind === "existing" && drag.current.nodeId === disableForId) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = drag.current.kind === "new" ? "copy" : "move";
        if (!hover) setHover(true);
      }}
      onDragLeave={() => setHover(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setHover(false);
        const c = drag.current;
        drag.setCurrent(null);
        if (!c) return;
        if (c.kind === "new") onDrop(c.payload);
        else onMoveExisting(c.nodeId);
      }}
      className={`h-1.5 rounded-full transition-all ${
        hover ? "h-8 bg-sky-400/20 ring-1 ring-sky-400/40" : "bg-transparent"
      }`}
    />
  );
}
