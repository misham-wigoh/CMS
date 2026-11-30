"use client";

import { useMemo, useState } from "react";
import { Input, Select, Textarea, FieldError } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { validateJsonLogicRule } from "@/lib/content/conditions";
import type { ContentField, JsonLogicRule } from "@/types";

type ComparableField = Pick<ContentField, "id" | "name" | "type" | "options">;

type SimpleOperator = "eq" | "neq" | "empty" | "notEmpty";

interface SimpleRule {
  fieldId: string;
  operator: SimpleOperator;
  value: string;
}

const OPERATOR_OPTIONS = [
  { value: "eq", label: "equals" },
  { value: "neq", label: "does not equal" },
  { value: "empty", label: "is empty" },
  { value: "notEmpty", label: "is not empty" },
];

function parseSimpleRule(rule: JsonLogicRule | undefined): SimpleRule | null {
  if (!rule || typeof rule !== "object" || Array.isArray(rule)) return null;
  const entries = Object.entries(rule);
  if (entries.length !== 1) return null;
  const [operator, operand] = entries[0];
  const readVar = (value: unknown) =>
    value &&
    typeof value === "object" &&
    "var" in value &&
    typeof (value as { var?: unknown }).var === "string"
      ? String((value as { var: string }).var).replace(/^values\./, "")
      : null;

  if ((operator === "==" || operator === "!=") && Array.isArray(operand)) {
    if (operand.length !== 2) return null;
    const [left, right] = operand;
    const fieldId = readVar(left);
    if (fieldId) {
      return {
        fieldId,
        operator: operator === "==" ? "eq" : "neq",
        value: typeof right === "string" ? right : JSON.stringify(right),
      };
    }
  }
  if (operator === "empty" && Array.isArray(operand) && operand.length === 1) {
    const fieldId = readVar(operand[0]);
    if (fieldId) return { fieldId, operator: "empty", value: "" };
  }
  if (operator === "!" && Array.isArray(operand) && operand.length === 1) {
    const inner = operand[0];
    if (inner && typeof inner === "object" && "empty" in inner) {
      const emptyOperand = (inner as { empty?: unknown }).empty;
      if (Array.isArray(emptyOperand) && emptyOperand.length === 1) {
        const fieldId = readVar(emptyOperand[0]);
        if (fieldId) return { fieldId, operator: "notEmpty", value: "" };
      }
    }
  }
  return null;
}

function coerceValue(field: ComparableField | undefined, raw: string): unknown {
  if (!field) return raw;
  if (field.type === "number") {
    const number = Number(raw);
    return Number.isFinite(number) ? number : raw;
  }
  if (field.type === "boolean") return raw === "true";
  return raw;
}

function buildSimpleRule(rule: SimpleRule, fields: ComparableField[]): JsonLogicRule {
  const field = fields.find((candidate) => candidate.id === rule.fieldId);
  const variable = { var: `values.${rule.fieldId}` };
  if (rule.operator === "empty") return { empty: [variable] };
  if (rule.operator === "notEmpty") return { "!": [{ empty: [variable] }] };
  const value = coerceValue(field, rule.value) as JsonLogicRule;
  return rule.operator === "eq" ? { "==": [variable, value] } : { "!=": [variable, value] };
}

export function ConditionEditor({
  value,
  onChange,
  fields,
  currentFieldId,
  error,
  label,
}: {
  value: JsonLogicRule | undefined;
  onChange: (rule: JsonLogicRule | undefined) => void;
  fields: ComparableField[];
  currentFieldId: string;
  error?: string;
  label: string;
}) {
  const initialSimple = useMemo(() => parseSimpleRule(value), [value]);
  const [mode, setMode] = useState<"builder" | "json">(
    value && !initialSimple ? "json" : "builder",
  );
  const [simple, setSimple] = useState<SimpleRule>(
    initialSimple ?? {
      fieldId: fields.find((field) => field.id !== currentFieldId)?.id ?? "",
      operator: "eq",
      value: "",
    },
  );
  const [jsonText, setJsonText] = useState(value ? JSON.stringify(value, null, 2) : "");
  const [jsonError, setJsonError] = useState<string | null>(null);

  const options = fields.filter((field) => field.id !== currentFieldId);
  const selectedField = fields.find((field) => field.id === simple.fieldId);

  function updateSimple(patch: Partial<SimpleRule>) {
    const next = { ...simple, ...patch };
    setSimple(next);
    onChange(buildSimpleRule(next, fields));
  }

  function updateJson(text: string) {
    setJsonText(text);
    if (!text.trim()) {
      setJsonError(null);
      onChange(undefined);
      return;
    }
    try {
      const parsed = JSON.parse(text) as JsonLogicRule;
      const validation = validateJsonLogicRule(parsed);
      if (validation) {
        setJsonError(validation);
        return;
      }
      setJsonError(null);
      onChange(parsed);
    } catch {
      setJsonError("Invalid JSON");
    }
  }

  if (!options.length) {
    return (
      <p className="text-[10.5px] leading-relaxed text-faint">
        Add another field first; a condition must reference a different field.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-medium text-graphite">{label}</span>
        <div className="flex items-center gap-0.5">
          <Button
            type="button"
            size="sm"
            variant={mode === "builder" ? "subtle" : "ghost"}
            className="h-6 px-1.5 text-[9px]"
            onClick={() => setMode("builder")}
          >
            Builder
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "json" ? "subtle" : "ghost"}
            className="h-6 px-1.5 text-[9px]"
            onClick={() => setMode("json")}
          >
            JSON
          </Button>
        </div>
      </div>

      {mode === "builder" ? (
        <div className="space-y-1.5">
          <Select
            value={simple.fieldId}
            onChange={(event) => updateSimple({ fieldId: event.target.value })}
            options={options.map((field) => ({ value: field.id, label: field.name }))}
            className="h-8 text-[11px]"
          />
          <div className="grid grid-cols-[1fr_1fr] gap-1.5">
            <Select
              value={simple.operator}
              onChange={(event) =>
                updateSimple({ operator: event.target.value as SimpleOperator })
              }
              options={OPERATOR_OPTIONS}
              className="h-8 text-[11px]"
            />
            <Input
              value={simple.value}
              disabled={simple.operator === "empty" || simple.operator === "notEmpty"}
              onChange={(event) => updateSimple({ value: event.target.value })}
              placeholder={
                selectedField?.type === "boolean"
                  ? "true / false"
                  : selectedField?.type === "number"
                    ? "Number"
                    : "Value"
              }
              className="h-8 text-[11px]"
            />
          </div>
          <p className="text-[9.5px] leading-relaxed text-faint">
            Rule: {JSON.stringify(buildSimpleRule(simple, fields))}
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          <Textarea
            value={jsonText}
            onChange={(event) => updateJson(event.target.value)}
            spellCheck={false}
            placeholder={'{ "==": [{ "var": "values.status" }, "published"] }'}
            className="mono min-h-[78px] text-[10px] leading-relaxed"
          />
          <p className="text-[9px] leading-relaxed text-faint">
            JSON Logic. Use <span className="mono">values.fieldId</span> or{" "}
            <span className="mono">role</span>.
          </p>
          {jsonError ? <p className="text-[10px] text-danger">{jsonError}</p> : null}
        </div>
      )}
      <FieldError>{error}</FieldError>
    </div>
  );
}
