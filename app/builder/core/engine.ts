import { isCondition, isGroup } from "./helpers";
import type {
  ConditionNode,
  ConditionOperator,
  ExpressionNode,
  GroupNode,
} from "./types";

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return "null";
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `[${v.map(formatValue).join(", ")}]`;
  return JSON.stringify(v);
}

function formatField(name: string): string {
  return /^[a-zA-Z_$][\w$]*$/.test(name) ? name : `data[${JSON.stringify(name)}]`;
}

export function generateExpression(node: ExpressionNode): string {
  if (isCondition(node)) return conditionExpression(node);
  return groupExpression(node);
}

function conditionExpression(c: ConditionNode): string {
  const f = formatField(c.field);
  const v = c.value;
  switch (c.operator) {
    case "==":
      return `${f} === ${formatValue(v)}`;
    case "!=":
      return `${f} !== ${formatValue(v)}`;
    case ">":
    case "<":
    case ">=":
    case "<=":
      return `${f} ${c.operator} ${formatValue(v)}`;
    case "contains":
      return `String(${f}).includes(${formatValue(v)})`;
    case "startsWith":
      return `String(${f}).startsWith(${formatValue(v)})`;
    case "endsWith":
      return `String(${f}).endsWith(${formatValue(v)})`;
    case "in":
      return `${formatValue(v)}.includes(${f})`;
    case "notIn":
      return `!${formatValue(v)}.includes(${f})`;
    case "regex":
      return `new RegExp(${formatValue(v)}).test(String(${f}))`;
    case "exists":
      return `${f} !== undefined && ${f} !== null`;
    case "isEmpty":
      return `(${f} === undefined || ${f} === null || ${f} === "")`;
    case "between": {
      const arr = Array.isArray(v) ? v : [0, 0];
      return `(${f} >= ${formatValue(arr[0])} && ${f} <= ${formatValue(arr[1])})`;
    }
    default:
      return "false";
  }
}

function groupExpression(g: GroupNode): string {
  if (g.operator === "NOT") {
    if (g.children.length === 0) return "true";
    if (g.children.length === 1) return `!(${generateExpression(g.children[0])})`;
    return `!(${g.children.map(generateExpression).join(" && ")})`;
  }
  if (g.children.length === 0) return g.operator === "AND" ? "true" : "false";
  if (g.children.length === 1) return generateExpression(g.children[0]);
  const joiner = g.operator === "AND" ? " && " : " || ";
  return `(${g.children.map(generateExpression).join(joiner)})`;
}

export function generatePretty(node: ExpressionNode, indent = 0): string {
  const pad = "  ".repeat(indent);
  if (isCondition(node)) return pad + conditionExpression(node);
  const g = node;
  if (g.children.length === 0) {
    return pad + (g.operator === "AND" ? "true" : g.operator === "OR" ? "false" : "true");
  }
  if (g.operator === "NOT") {
    if (g.children.length === 1) {
      return pad + `!(\n${generatePretty(g.children[0], indent + 1)}\n${pad})`;
    }
    const inner = g.children
      .map((c) => generatePretty(c, indent + 1))
      .join("\n" + pad + "  &&\n");
    return pad + `!(\n${inner}\n${pad})`;
  }
  if (g.children.length === 1) return generatePretty(g.children[0], indent);
  const joiner = g.operator === "AND" ? "&&" : "||";
  const inner = g.children
    .map((c) => generatePretty(c, indent + 1))
    .join(`\n${pad}  ${joiner}\n`);
  return pad + `(\n${inner}\n${pad})`;
}

const OP_LABELS: Record<ConditionOperator, string> = {
  "==": "is",
  "!=": "is not",
  ">": ">",
  "<": "<",
  ">=": ">=",
  "<=": "<=",
  contains: "contains",
  startsWith: "starts with",
  endsWith: "ends with",
  in: "in",
  notIn: "not in",
  regex: "matches",
  exists: "exists",
  isEmpty: "is empty",
  between: "between",
};

export function humanReadable(node: ExpressionNode): string {
  if (isGroup(node)) {
    if (node.children.length === 0) return "(empty)";
    if (node.operator === "NOT") {
      return `NOT (${node.children.map(humanReadable).join(" AND ")})`;
    }
    if (node.children.length === 1) return humanReadable(node.children[0]);
    return `(${node.children.map(humanReadable).join(` ${node.operator} `)})`;
  }
  const c = node;
  if (c.operator === "exists" || c.operator === "isEmpty") {
    return `${c.field} ${OP_LABELS[c.operator]}`;
  }
  if (c.operator === "between" && Array.isArray(c.value)) {
    return `${c.field} between ${c.value[0]} and ${c.value[1]}`;
  }
  return `${c.field} ${OP_LABELS[c.operator]} ${formatValue(c.value)}`;
}
