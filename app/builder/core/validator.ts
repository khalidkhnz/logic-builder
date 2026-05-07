import { isCondition, isGroup } from "./helpers";
import {
  COLLECTION_OPERATORS,
  NO_VALUE_OPERATORS,
  RANGE_OPERATORS,
  type ExpressionNode,
  type Schema,
  type ValidationIssue,
  type ValidationResult,
} from "./types";

export function validate(root: ExpressionNode, schema?: Schema): ValidationResult {
  const issues: ValidationIssue[] = [];
  walk(root, issues, schema);
  return { valid: issues.every((i) => i.level !== "error"), issues };
}

function walk(node: ExpressionNode, issues: ValidationIssue[], schema?: Schema) {
  if (isGroup(node)) {
    if (node.children.length === 0) {
      issues.push({
        nodeId: node.id,
        level: "warning",
        message: `Empty ${node.operator} group — will default to ${
          node.operator === "OR" ? "false" : "true"
        }.`,
      });
    }
    if (node.operator === "NOT" && node.children.length > 1) {
      issues.push({
        nodeId: node.id,
        level: "warning",
        message: "NOT group has multiple children; they will be combined with AND before negation.",
      });
    }
    for (const c of node.children) walk(c, issues, schema);
    return;
  }

  if (isCondition(node)) {
    if (!node.field || !node.field.trim()) {
      issues.push({
        nodeId: node.id,
        level: "error",
        message: "Condition is missing a field.",
      });
    }
    if (schema && schema.length > 0) {
      const f = schema.find((s) => s.name === node.field);
      if (!f) {
        issues.push({
          nodeId: node.id,
          level: "warning",
          message: `Field "${node.field}" is not in schema.`,
        });
      } else if (f.type !== node.valueType) {
        issues.push({
          nodeId: node.id,
          level: "warning",
          message: `Value type ${node.valueType} does not match schema type ${f.type}.`,
        });
      }
    }

    if (NO_VALUE_OPERATORS.includes(node.operator)) return;

    if (RANGE_OPERATORS.includes(node.operator)) {
      if (!Array.isArray(node.value) || node.value.length !== 2) {
        issues.push({
          nodeId: node.id,
          level: "error",
          message: "Between requires a [min, max] pair.",
        });
      }
      return;
    }

    if (COLLECTION_OPERATORS.includes(node.operator)) {
      if (!Array.isArray(node.value) || node.value.length === 0) {
        issues.push({
          nodeId: node.id,
          level: "error",
          message: "Provide at least one value for in / notIn.",
        });
      }
      return;
    }

    if (node.value === "" && node.valueType === "string" && node.operator !== "==" && node.operator !== "!=") {
      issues.push({
        nodeId: node.id,
        level: "warning",
        message: "Condition value is empty.",
      });
    }
  }
}
