export type NodeId = string;

export type GroupOperator = "AND" | "OR" | "NOT";

export type ConditionOperator =
  | "=="
  | "!="
  | ">"
  | "<"
  | ">="
  | "<="
  | "contains"
  | "startsWith"
  | "endsWith"
  | "in"
  | "notIn"
  | "regex"
  | "exists"
  | "isEmpty"
  | "between";

export type ValueType = "string" | "number" | "boolean";

export interface BaseNode {
  id: NodeId;
}

export interface GroupNode extends BaseNode {
  type: "group";
  operator: GroupOperator;
  children: ExpressionNode[];
  collapsed?: boolean;
}

export interface ConditionNode extends BaseNode {
  type: "condition";
  field: string;
  operator: ConditionOperator;
  value: string | number | boolean | null | Array<string | number>;
  valueType: ValueType;
}

export type ExpressionNode = GroupNode | ConditionNode;

export interface FieldSchema {
  name: string;
  label?: string;
  type: ValueType;
  options?: Array<string | number>;
}

export type Schema = FieldSchema[];

export interface ValidationIssue {
  nodeId: NodeId;
  message: string;
  level: "error" | "warning";
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export const GROUP_OPERATORS: GroupOperator[] = ["AND", "OR", "NOT"];

export const CONDITION_OPERATORS: ConditionOperator[] = [
  "==",
  "!=",
  ">",
  "<",
  ">=",
  "<=",
  "contains",
  "startsWith",
  "endsWith",
  "in",
  "notIn",
  "regex",
  "exists",
  "isEmpty",
  "between",
];

export const NUMERIC_OPERATORS: ConditionOperator[] = [">", "<", ">=", "<="];
export const STRING_ONLY_OPERATORS: ConditionOperator[] = [
  "contains",
  "startsWith",
  "endsWith",
  "regex",
];
export const COLLECTION_OPERATORS: ConditionOperator[] = ["in", "notIn"];
export const RANGE_OPERATORS: ConditionOperator[] = ["between"];
export const NO_VALUE_OPERATORS: ConditionOperator[] = ["exists", "isEmpty"];

export function operatorsForType(type: ValueType): ConditionOperator[] {
  switch (type) {
    case "number":
      return [
        "==",
        "!=",
        ">",
        "<",
        ">=",
        "<=",
        "in",
        "notIn",
        "between",
        "exists",
        "isEmpty",
      ];
    case "boolean":
      return ["==", "!=", "exists", "isEmpty"];
    case "string":
    default:
      return [
        "==",
        "!=",
        "contains",
        "startsWith",
        "endsWith",
        "regex",
        "in",
        "notIn",
        "exists",
        "isEmpty",
      ];
  }
}
