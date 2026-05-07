import { isCondition } from "./helpers";
import type { ConditionNode, ExpressionNode, GroupNode } from "./types";

export type EvalRecord = Record<string, unknown>;

export interface EvalResult {
  result: boolean;
  trace: TraceEntry[];
}

export interface TraceEntry {
  nodeId: string;
  result: boolean;
  reason: string;
}

function getField(data: EvalRecord, name: string): unknown {
  if (name in data) return data[name];
  if (name.includes(".")) {
    return name
      .split(".")
      .reduce<unknown>((acc, key) => {
        if (acc === null || acc === undefined) return undefined;
        if (typeof acc === "object") return (acc as EvalRecord)[key];
        return undefined;
      }, data);
  }
  return undefined;
}

function evaluateCondition(c: ConditionNode, data: EvalRecord): boolean {
  const left = getField(data, c.field);
  const right = c.value;
  switch (c.operator) {
    case "==":
      return left === right;
    case "!=":
      return left !== right;
    case ">":
      return Number(left) > Number(right);
    case "<":
      return Number(left) < Number(right);
    case ">=":
      return Number(left) >= Number(right);
    case "<=":
      return Number(left) <= Number(right);
    case "contains":
      return String(left ?? "").includes(String(right ?? ""));
    case "startsWith":
      return String(left ?? "").startsWith(String(right ?? ""));
    case "endsWith":
      return String(left ?? "").endsWith(String(right ?? ""));
    case "in":
      return Array.isArray(right) && (right as unknown[]).includes(left);
    case "notIn":
      return Array.isArray(right) && !(right as unknown[]).includes(left);
    case "regex":
      try {
        return new RegExp(String(right ?? "")).test(String(left ?? ""));
      } catch {
        return false;
      }
    case "exists":
      return left !== undefined && left !== null;
    case "isEmpty":
      return left === undefined || left === null || left === "";
    case "between": {
      const arr = Array.isArray(right) ? right : [0, 0];
      const n = Number(left);
      return n >= Number(arr[0]) && n <= Number(arr[1]);
    }
    default:
      return false;
  }
}

function evaluateGroup(g: GroupNode, data: EvalRecord, trace: TraceEntry[]): boolean {
  if (g.children.length === 0) {
    return g.operator === "AND" ? true : g.operator === "OR" ? false : true;
  }
  if (g.operator === "AND") {
    return g.children.every((c) => evalNode(c, data, trace));
  }
  if (g.operator === "OR") {
    return g.children.some((c) => evalNode(c, data, trace));
  }
  return !g.children.every((c) => evalNode(c, data, trace));
}

function evalNode(node: ExpressionNode, data: EvalRecord, trace: TraceEntry[]): boolean {
  if (isCondition(node)) {
    const r = evaluateCondition(node, data);
    trace.push({
      nodeId: node.id,
      result: r,
      reason: `${node.field} ${node.operator} ${JSON.stringify(node.value)} → ${r}`,
    });
    return r;
  }
  const r = evaluateGroup(node, data, trace);
  trace.push({
    nodeId: node.id,
    result: r,
    reason: `${node.operator} group (${node.children.length} children) → ${r}`,
  });
  return r;
}

export function evaluate(root: ExpressionNode, data: EvalRecord): EvalResult {
  const trace: TraceEntry[] = [];
  const result = evalNode(root, data, trace);
  return { result, trace };
}
