import jsonLogic from "json-logic-js";
import type { ContentField, ContentType, FieldValues, JsonLogicRule, Role } from "@/types";

/**
 * A small, audited subset of JSON Logic used for field visibility.
 * Do not register arbitrary operations here: condition rules are stored in
 * content types and evaluated on both the client and the server.
 */
const ALLOWED_OPERATORS = new Set([
  "var",
  "and",
  "or",
  "!",
  "!!",
  "==",
  "===",
  "!=",
  "!==",
  ">",
  ">=",
  "<",
  "<=",
  "in",
  "cat",
  "substr",
  "missing",
  "missing_some",
  "if",
  "empty",
  "some",
  "all",
  "none",
]);

const MAX_RULE_BYTES = 8_000;
const MAX_DEPTH = 8;

export interface ConditionContext {
  values: FieldValues;
  role?: Role;
  now?: number;
}

export function validateJsonLogicRule(rule: unknown, depth = 0): string | null {
  if (depth > MAX_DEPTH) return "Condition rule is nested too deeply";
  if (rule === null || typeof rule === "string" || typeof rule === "number" || typeof rule === "boolean") {
    return null;
  }
  if (Array.isArray(rule)) {
    for (const item of rule) {
      const error = validateJsonLogicRule(item, depth + 1);
      if (error) return error;
    }
    return null;
  }
  if (typeof rule !== "object") return "Condition rule must be JSON";

  const entries = Object.entries(rule as Record<string, unknown>);
  if (!entries.length) return "Condition rule cannot be empty";

  for (const [operator, operand] of entries) {
    if (!ALLOWED_OPERATORS.has(operator)) {
      return `Unsupported condition operator "${operator}"`;
    }
    const error = validateJsonLogicRule(operand, depth + 1);
    if (error) return error;
  }
  return null;
}

export function assertValidJsonLogicRule(rule: unknown): void {
  const error = validateJsonLogicRule(rule);
  if (error) throw new Error(error);
  if (JSON.stringify(rule).length > MAX_RULE_BYTES) {
    throw new Error("Condition rule is too large");
  }
}

export function evaluateCondition(
  rule: JsonLogicRule | undefined,
  context: ConditionContext,
): boolean {
  if (rule === undefined || rule === null) return true;
  try {
    const evaluationContext = {
      values: context.values ?? {},
      role: context.role,
      now: context.now ?? Date.now(),
    };
    return Boolean(jsonLogic.apply(rule as never, evaluationContext));
  } catch {
    // A malformed rule must not block editing. The builder validates rules when
    // the content type is saved.
    return true;
  }
}

export function isFieldVisible(field: ContentField, context: ConditionContext): boolean {
  return evaluateCondition(field.conditions?.show, context);
}

export function isFieldDisabled(field: ContentField, context: ConditionContext): boolean {
  if (field.conditions?.disable === undefined) return false;
  return evaluateCondition(field.conditions.disable, context);
}

/**
 * Remove values for fields configured with `clearOnDisabled` when their
 * visibility rule no longer matches. Runs repeatedly so a cleared field can
 * make a dependent field hidden too.
 */
export function pruneConditionalFields(
  contentType: ContentType,
  values: FieldValues,
  role?: Role,
): FieldValues {
  const current: FieldValues = { ...values };
  for (let pass = 0; pass < 4; pass += 1) {
    let changed = false;
    for (const field of contentType.fields) {
      if (!field.conditions?.clearOnDisabled) continue;
      if (isFieldVisible(field, { values: current, role })) continue;
      if (current[field.id] !== undefined) {
        delete current[field.id];
        changed = true;
      }
    }
    if (!changed) break;
  }
  return current;
}
