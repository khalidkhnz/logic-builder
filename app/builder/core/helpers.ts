import type {
  ConditionNode,
  ExpressionNode,
  GroupNode,
  GroupOperator,
  NodeId,
  Schema,
  ValueType,
} from "./types";

let counter = 0;
export function newId(prefix = "n"): NodeId {
  counter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${counter}_${rand}`;
}

export function makeGroup(
  operator: GroupOperator = "AND",
  children: ExpressionNode[] = [],
): GroupNode {
  return { id: newId("g"), type: "group", operator, children };
}

export function makeCondition(schema: Schema = []): ConditionNode {
  const field = schema[0];
  const valueType: ValueType = field?.type ?? "string";
  return {
    id: newId("c"),
    type: "condition",
    field: field?.name ?? "field",
    operator: "==",
    value: defaultValueFor(valueType),
    valueType,
  };
}

export function defaultValueFor(t: ValueType) {
  if (t === "number") return 0;
  if (t === "boolean") return true;
  return "";
}

export function isGroup(n: ExpressionNode): n is GroupNode {
  return n.type === "group";
}

export function isCondition(n: ExpressionNode): n is ConditionNode {
  return n.type === "condition";
}

export function cloneNode<T extends ExpressionNode>(n: T): T {
  if (isGroup(n)) {
    return {
      ...n,
      id: newId("g"),
      children: n.children.map((c) => cloneNode(c)),
    } as T;
  }
  return { ...n, id: newId("c") } as T;
}

export function findNode(
  root: ExpressionNode,
  id: NodeId,
): ExpressionNode | null {
  if (root.id === id) return root;
  if (isGroup(root)) {
    for (const child of root.children) {
      const hit = findNode(child, id);
      if (hit) return hit;
    }
  }
  return null;
}

export function findParent(
  root: ExpressionNode,
  id: NodeId,
): GroupNode | null {
  if (!isGroup(root)) return null;
  for (const child of root.children) {
    if (child.id === id) return root;
    if (isGroup(child)) {
      const hit = findParent(child, id);
      if (hit) return hit;
    }
  }
  return null;
}

export function depthOf(root: ExpressionNode, id: NodeId, depth = 0): number {
  if (root.id === id) return depth;
  if (isGroup(root)) {
    for (const child of root.children) {
      const d = depthOf(child, id, depth + 1);
      if (d >= 0) return d;
    }
  }
  return -1;
}

export function countNodes(root: ExpressionNode): number {
  if (isCondition(root)) return 1;
  return 1 + root.children.reduce((sum, c) => sum + countNodes(c), 0);
}

export function isAncestor(
  ancestor: ExpressionNode,
  descendantId: NodeId,
): boolean {
  if (!isGroup(ancestor)) return false;
  for (const c of ancestor.children) {
    if (c.id === descendantId) return true;
    if (isGroup(c) && isAncestor(c, descendantId)) return true;
  }
  return false;
}
