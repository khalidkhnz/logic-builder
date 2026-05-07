import { isCondition, isGroup, newId } from "./helpers";
import type { ExpressionNode, GroupNode } from "./types";

export function serialize(node: ExpressionNode, pretty = true): string {
  return JSON.stringify(stripIds(node), null, pretty ? 2 : 0);
}

function stripIds(node: ExpressionNode): unknown {
  if (isGroup(node)) {
    return {
      type: "group",
      operator: node.operator,
      ...(node.collapsed ? { collapsed: true } : {}),
      children: node.children.map(stripIds),
    };
  }
  return {
    type: "condition",
    field: node.field,
    operator: node.operator,
    valueType: node.valueType,
    value: node.value,
  };
}

export function deserialize(json: string): ExpressionNode {
  const parsed: unknown = JSON.parse(json);
  return rebuild(parsed);
}

function rebuild(raw: unknown): ExpressionNode {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid JSON: expected object.");
  }
  const r = raw as Record<string, unknown>;
  if (r.type === "group") {
    const operator = r.operator;
    if (operator !== "AND" && operator !== "OR" && operator !== "NOT") {
      throw new Error(`Invalid group operator: ${String(operator)}`);
    }
    const children = Array.isArray(r.children) ? r.children : [];
    const node: GroupNode = {
      id: newId("g"),
      type: "group",
      operator,
      children: children.map(rebuild),
    };
    if (r.collapsed === true) node.collapsed = true;
    return node;
  }
  if (r.type === "condition") {
    const valueType = r.valueType === "number" || r.valueType === "boolean" ? r.valueType : "string";
    return {
      id: newId("c"),
      type: "condition",
      field: typeof r.field === "string" ? r.field : "field",
      operator: (r.operator as ExpressionNode extends { operator: infer O } ? O : never) ?? ("==" as never),
      valueType,
      value: r.value as ExpressionNode extends { value: infer V } ? V : never,
    } as ExpressionNode;
  }
  throw new Error(`Unknown node type: ${String(r.type)}`);
}

export function isValidTree(node: ExpressionNode): boolean {
  if (isCondition(node)) return typeof node.field === "string";
  return node.children.every(isValidTree);
}
