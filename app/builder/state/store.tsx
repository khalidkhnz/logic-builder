"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import {
  cloneNode,
  findNode,
  findParent,
  isAncestor,
  isGroup,
  makeCondition,
  makeGroup,
} from "../core/helpers";
import type {
  ConditionNode,
  ExpressionNode,
  GroupNode,
  GroupOperator,
  NodeId,
  Schema,
} from "../core/types";

const STORAGE_KEY = "expression-builder:v1";

const DEFAULT_SCHEMA: Schema = [
  { name: "age", type: "number" },
  { name: "country", type: "string" },
  { name: "role", type: "string", options: ["ADMIN", "USER", "GUEST"] },
  { name: "isAdmin", type: "boolean" },
  { name: "score", type: "number" },
  { name: "email", type: "string" },
];

function defaultTree(): GroupNode {
  const root = makeGroup("AND", [
    {
      ...makeCondition(DEFAULT_SCHEMA),
      field: "age",
      operator: ">",
      value: 18,
      valueType: "number",
    } satisfies ConditionNode,
    makeGroup("OR", [
      {
        ...makeCondition(DEFAULT_SCHEMA),
        field: "country",
        operator: "==",
        value: "US",
        valueType: "string",
      } satisfies ConditionNode,
      {
        ...makeCondition(DEFAULT_SCHEMA),
        field: "role",
        operator: "==",
        value: "ADMIN",
        valueType: "string",
      } satisfies ConditionNode,
    ]),
  ]);
  return root;
}

interface State {
  tree: GroupNode;
  schema: Schema;
  past: GroupNode[];
  future: GroupNode[];
  selectedId: NodeId | null;
  dataset: Record<string, unknown>[];
}

type Action =
  | { type: "ADD_NODE"; parentId: NodeId; node: ExpressionNode; index?: number }
  | { type: "REMOVE_NODE"; nodeId: NodeId }
  | { type: "DUPLICATE_NODE"; nodeId: NodeId }
  | { type: "UPDATE_CONDITION"; nodeId: NodeId; patch: Partial<ConditionNode> }
  | { type: "SET_GROUP_OPERATOR"; nodeId: NodeId; operator: GroupOperator }
  | { type: "TOGGLE_COLLAPSE"; nodeId: NodeId }
  | { type: "MOVE_NODE"; nodeId: NodeId; targetParentId: NodeId; index: number }
  | { type: "REPLACE_TREE"; tree: GroupNode }
  | { type: "RESET" }
  | { type: "SET_SCHEMA"; schema: Schema }
  | { type: "SET_DATASET"; dataset: Record<string, unknown>[]; schema?: Schema }
  | { type: "SELECT"; nodeId: NodeId | null }
  | { type: "UNDO" }
  | { type: "REDO" }
  | { type: "HYDRATE"; state: Partial<State> };

const HISTORY_LIMIT = 100;

function withHistory(state: State, mutate: (tree: GroupNode) => GroupNode): State {
  const next = mutate(structuredClone(state.tree));
  if (next === state.tree) return state;
  const past = [...state.past, state.tree].slice(-HISTORY_LIMIT);
  return { ...state, tree: next, past, future: [] };
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "HYDRATE":
      return { ...state, ...action.state } as State;

    case "ADD_NODE":
      return withHistory(state, (tree) => {
        const parent = findNode(tree, action.parentId);
        if (!parent || !isGroup(parent)) return tree;
        const idx =
          action.index === undefined ? parent.children.length : action.index;
        parent.children.splice(idx, 0, action.node);
        return tree;
      });

    case "REMOVE_NODE":
      return withHistory(state, (tree) => {
        if (tree.id === action.nodeId) return tree;
        const parent = findParent(tree, action.nodeId);
        if (!parent) return tree;
        parent.children = parent.children.filter((c) => c.id !== action.nodeId);
        return tree;
      });

    case "DUPLICATE_NODE":
      return withHistory(state, (tree) => {
        const target = findNode(tree, action.nodeId);
        if (!target || tree.id === action.nodeId) return tree;
        const parent = findParent(tree, action.nodeId);
        if (!parent) return tree;
        const idx = parent.children.findIndex((c) => c.id === action.nodeId);
        const copy = cloneNode(target);
        parent.children.splice(idx + 1, 0, copy);
        return tree;
      });

    case "UPDATE_CONDITION":
      return withHistory(state, (tree) => {
        const target = findNode(tree, action.nodeId);
        if (!target || target.type !== "condition") return tree;
        Object.assign(target, action.patch);
        return tree;
      });

    case "SET_GROUP_OPERATOR":
      return withHistory(state, (tree) => {
        const target = findNode(tree, action.nodeId);
        if (!target || target.type !== "group") return tree;
        target.operator = action.operator;
        return tree;
      });

    case "TOGGLE_COLLAPSE":
      return withHistory(state, (tree) => {
        const target = findNode(tree, action.nodeId);
        if (!target || target.type !== "group") return tree;
        target.collapsed = !target.collapsed;
        return tree;
      });

    case "MOVE_NODE":
      return withHistory(state, (tree) => {
        if (action.nodeId === action.targetParentId) return tree;
        const node = findNode(tree, action.nodeId);
        if (!node) return tree;
        if (isGroup(node) && isAncestor(node, action.targetParentId)) return tree;
        const target = findNode(tree, action.targetParentId);
        if (!target || !isGroup(target)) return tree;
        const parent = findParent(tree, action.nodeId);
        if (!parent) return tree;
        const oldIdx = parent.children.findIndex((c) => c.id === action.nodeId);
        if (oldIdx < 0) return tree;
        const [moved] = parent.children.splice(oldIdx, 1);
        let idx = action.index;
        if (parent === target && idx > oldIdx) idx -= 1;
        idx = Math.max(0, Math.min(idx, target.children.length));
        target.children.splice(idx, 0, moved);
        return tree;
      });

    case "REPLACE_TREE":
      return withHistory(state, () => action.tree);

    case "RESET":
      return withHistory(state, () => defaultTree());

    case "SET_SCHEMA":
      return { ...state, schema: action.schema };

    case "SET_DATASET":
      return {
        ...state,
        dataset: action.dataset,
        schema: action.schema ?? state.schema,
      };

    case "SELECT":
      return { ...state, selectedId: action.nodeId };

    case "UNDO": {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        ...state,
        tree: previous,
        past: state.past.slice(0, -1),
        future: [state.tree, ...state.future],
      };
    }

    case "REDO": {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        ...state,
        tree: next,
        past: [...state.past, state.tree],
        future: state.future.slice(1),
      };
    }

    default:
      return state;
  }
}

interface Ctx {
  state: State;
  dispatch: React.Dispatch<Action>;
  canUndo: boolean;
  canRedo: boolean;
  addCondition: (parentId: NodeId) => void;
  addGroup: (parentId: NodeId, op?: GroupOperator) => void;
  remove: (id: NodeId) => void;
  duplicate: (id: NodeId) => void;
  updateCondition: (id: NodeId, patch: Partial<ConditionNode>) => void;
  setGroupOperator: (id: NodeId, op: GroupOperator) => void;
  toggleCollapse: (id: NodeId) => void;
  move: (id: NodeId, targetParentId: NodeId, index: number) => void;
  replaceTree: (tree: GroupNode) => void;
  reset: () => void;
  setSchema: (schema: Schema) => void;
  setDataset: (dataset: Record<string, unknown>[], schema?: Schema) => void;
  select: (id: NodeId | null) => void;
  undo: () => void;
  redo: () => void;
}

const BuilderContext = createContext<Ctx | null>(null);

export function BuilderProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    tree: defaultTree(),
    schema: DEFAULT_SCHEMA,
    past: [],
    future: [],
    selectedId: null,
    dataset: [],
  }));

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        tree?: GroupNode;
        schema?: Schema;
        dataset?: Record<string, unknown>[];
      };
      if (parsed.tree) {
        dispatch({
          type: "HYDRATE",
          state: {
            tree: parsed.tree,
            schema: parsed.schema ?? DEFAULT_SCHEMA,
            dataset: parsed.dataset ?? [],
          },
        });
      }
    } catch {
      // ignore corrupt storage
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const payload = JSON.stringify({
      tree: state.tree,
      schema: state.schema,
      dataset: state.dataset,
    });
    localStorage.setItem(STORAGE_KEY, payload);
  }, [state.tree, state.schema, state.dataset]);

  const value = useMemo<Ctx>(() => {
    return {
      state,
      dispatch,
      canUndo: state.past.length > 0,
      canRedo: state.future.length > 0,
      addCondition: (parentId) =>
        dispatch({
          type: "ADD_NODE",
          parentId,
          node: makeCondition(state.schema),
        }),
      addGroup: (parentId, op = "AND") =>
        dispatch({
          type: "ADD_NODE",
          parentId,
          node: makeGroup(op),
        }),
      remove: (id) => dispatch({ type: "REMOVE_NODE", nodeId: id }),
      duplicate: (id) => dispatch({ type: "DUPLICATE_NODE", nodeId: id }),
      updateCondition: (id, patch) =>
        dispatch({ type: "UPDATE_CONDITION", nodeId: id, patch }),
      setGroupOperator: (id, op) =>
        dispatch({ type: "SET_GROUP_OPERATOR", nodeId: id, operator: op }),
      toggleCollapse: (id) => dispatch({ type: "TOGGLE_COLLAPSE", nodeId: id }),
      move: (id, targetParentId, index) =>
        dispatch({ type: "MOVE_NODE", nodeId: id, targetParentId, index }),
      replaceTree: (tree) => dispatch({ type: "REPLACE_TREE", tree }),
      reset: () => dispatch({ type: "RESET" }),
      setSchema: (schema) => dispatch({ type: "SET_SCHEMA", schema }),
      setDataset: (dataset, schema) =>
        dispatch({ type: "SET_DATASET", dataset, schema }),
      select: (id) => dispatch({ type: "SELECT", nodeId: id }),
      undo: () => dispatch({ type: "UNDO" }),
      redo: () => dispatch({ type: "REDO" }),
    };
  }, [state]);

  return <BuilderContext.Provider value={value}>{children}</BuilderContext.Provider>;
}

export function useBuilder(): Ctx {
  const ctx = useContext(BuilderContext);
  if (!ctx) throw new Error("useBuilder must be used inside BuilderProvider");
  return ctx;
}

export function useNodeById(id: NodeId): ExpressionNode | null {
  const { state } = useBuilder();
  return useMemo(() => findNode(state.tree, id), [state.tree, id]);
}

export { DEFAULT_SCHEMA };
