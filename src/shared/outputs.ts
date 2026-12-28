import type { Comparison, ComparisonItem } from "./schemas";
import { checkQuote } from "./quoteCheck";

export type ItemStatus = "confirmed" | "unclear" | "missing" | "unverified";
export type Handling = "none" | "ask" | "suggest_default" | "leave_out";

export type DecisionState =
  | "accepted"
  | "rejected"
  | { kind: "edited"; text: string };

/** A decision after quote verification and user review. */
export interface DecisionItem {
  id: string;
  label: string;
  status: ItemStatus;
  handling: Handling;
  why: string;
  quote: string | null;
  /** Highlight range in the original request, when verified. */
  quoteStart: number | null;
  quoteEnd: number | null;
  question: string | null;
  suggestedDefault: string | null;
  priority: number;
  decision: DecisionState;
  /** True when the item was removed from outputs via the "Remove" action. */
  removedFromOutputs: boolean;
}

export interface ProcessedAnalysis {
  goal: string;
  workType: string;
  needsExpertReview: boolean;
  expertReviewNote: string | null;
  items: DecisionItem[];
  /** ids of items that failed quote verification */
  unverifiedIds: string[];
}

export const MAX_QUESTIONS = 7;

/**
 * Verify every quote, split verified/unverified, and keep nothing that the
 * model asserted about the client without a quote. Pure function.
 */
export function processAnalysis(
  requestText: string,
  comparison: Comparison
): ProcessedAnalysis {
  const items: DecisionItem[] = [];
  const unverifiedIds: string[] = [];

  for (const item of comparison.items) {
    const needsQuote = item.status === "confirmed" || item.status === "unclear";

    if (needsQuote) {
      if (!item.quote) {
        unverifiedIds.push(item.id);
        continue;
      }
      const check = checkQuote(requestText, item.quote);
      if (!check.verified) {
        unverifiedIds.push(item.id);
        continue;
      }
      items.push(toDecisionItem(item, check.match!.start, check.match!.end));
      continue;
    }

    // missing or leave_out items carry no quote.
    items.push(toDecisionItem(item, null, null));
  }

  return {
    goal: comparison.goal,
    workType: comparison.workType,
    needsExpertReview: comparison.needsExpertReview,
    expertReviewNote: comparison.expertReviewNote,
    items,
    unverifiedIds,
  };
}

function toDecisionItem(
  item: ComparisonItem,
  start: number | null,
  end: number | null
): DecisionItem {
  return {
    id: item.id,
    label: item.label,
    status:
      item.status === "confirmed" || item.status === "unclear" || item.status === "missing"
        ? item.status
        : "missing",
    handling: item.handling,
    why: item.why,
    quote: item.quote,
    quoteStart: start,
    quoteEnd: end,
    question: item.question,
    suggestedDefault: item.suggestedDefault,
    priority: item.priority,
    decision: item.suggestedDefault ? { kind: "edited", text: "" } : "accepted",
    removedFromOutputs: false,
  };
}

/**
 * Build the question list: verified/missing items with handling "ask",
 * ranked by priority, deduplicated, capped at 7.
 */
export function buildQuestions(items: DecisionItem[]): string[] {
  const questions = items
    .filter((i) => i.handling === "ask" && i.question && !i.removedFromOutputs)
    .filter((i) => i.decision !== "rejected")
    .sort((a, b) => a.priority - b.priority)
    .map((i) => i.question as string);

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const q of questions) {
    const key = normaliseForDedupe(q);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(q);
  }
  return unique.slice(0, MAX_QUESTIONS);
}

function normaliseForDedupe(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Brief line for an item: its confirmed content, or "To be confirmed". */
export function briefLineFor(item: DecisionItem): string | null {
  if (item.removedFromOutputs || item.decision === "rejected") return null;
  if (item.handling === "leave_out") return null;

  if (item.status === "confirmed" && item.decision !== "rejected") {
    return item.quote?.trim() || null;
  }
  if (item.decision === "accepted" && item.suggestedDefault && item.handling === "suggest_default") {
    return item.suggestedDefault;
  }
  return "To be confirmed";
}

export interface ChecklistEntry {
  id: string;
  text: string;
  source: "confirmed" | "accepted-default" | "unresolved";
}

/**
 * Checklist entries: verified confirmed items plus accepted suggested
 * defaults. Unresolved items appear as "To be confirmed".
 */
export function buildChecklist(items: DecisionItem[]): ChecklistEntry[] {
  const entries: ChecklistEntry[] = [];
  for (const item of items) {
    if (item.removedFromOutputs || item.decision === "rejected") continue;
    if (item.handling === "leave_out") continue;

    if (item.status === "confirmed" && item.quote) {
      entries.push({ id: item.id, text: item.quote.trim(), source: "confirmed" });
      continue;
    }
    if (
      item.handling === "suggest_default" &&
      item.decision === "accepted" &&
      item.suggestedDefault
    ) {
      entries.push({ id: item.id, text: item.suggestedDefault, source: "accepted-default" });
      continue;
    }
    entries.push({ id: item.id, text: "To be confirmed", source: "unresolved" });
  }
  return entries;
}

export interface BriefSection {
  heading: string;
  lines: string[];
}

export interface GeneratedOutputs {
  brief: BriefSection[];
  checklist: ChecklistEntry[];
  questions: string[];
}

/**
 * Final outputs, in their own module-ready shape so a future "send" feature
 * can consume them without touching the UI.
 */
export function generateOutputs(analysis: ProcessedAnalysis): GeneratedOutputs {
  const items = analysis.items;
  const scope: string[] = [];
  const open: string[] = [];
  const approach: string[] = [];

  for (const item of items) {
    if (item.handling === "leave_out" || item.removedFromOutputs || item.decision === "rejected") {
      continue;
    }
    if (item.status === "confirmed") {
      const line = item.quote?.trim();
      if (line) scope.push(line);
      continue;
    }
    if (
      item.handling === "suggest_default" &&
      item.decision === "accepted" &&
      item.suggestedDefault
    ) {
      scope.push(item.suggestedDefault);
      continue;
    }
    const line = item.label.trim();
    if (line) open.push(`${line}: to be confirmed`);
  }

  for (const item of items) {
    if (item.handling === "leave_out" || item.removedFromOutputs || item.decision === "rejected") {
      continue;
    }
    if (item.status === "missing" && item.why) {
      approach.push(item.why);
    }
  }

  const brief: BriefSection[] = [
    { heading: "Goal", lines: [analysis.goal || "To be confirmed"] },
    { heading: "Type of work", lines: [analysis.workType || "To be confirmed"] },
    { heading: "Agreed scope", lines: scope.length ? scope : ["To be confirmed"] },
    { heading: "To be confirmed", lines: open.length ? open : ["Nothing outstanding."] },
  ];
  if (approach.length) {
    brief.push({ heading: "Why these points matter", lines: approach });
  }
  if (analysis.needsExpertReview) {
    brief.push({
      heading: "Needs expert review",
      lines: [analysis.expertReviewNote || "This work touches regulated or safety-critical ground; a qualified professional should review it."],
    });
  }

  return {
    brief,
    checklist: buildChecklist(items),
    questions: buildQuestions(items),
  };
}
