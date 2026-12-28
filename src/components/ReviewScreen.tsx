import { useMemo } from "react";
import type { ProcessedAnalysis, DecisionItem } from "../shared/outputs";
import type { GeneratedOutputs } from "../shared/outputs";

interface Props {
  requestText: string;
  analysis: ProcessedAnalysis;
  outputs: GeneratedOutputs;
  onUpdateItem: (id: string, patch: Partial<DecisionItem>) => void;
  onContinue: () => void;
  onEditRequest: () => void;
}

const STATUS_LABEL: Record<DecisionItem["status"], string> = {
  confirmed: "Confirmed — said by the client",
  unclear: "Unclear — stated but vague",
  missing: "Missing — not stated",
  unverified: "Could not verify",
};

const STATUS_COLOR: Record<DecisionItem["status"], string> = {
  confirmed: "bg-status-confirmed",
  unclear: "bg-status-unclear",
  missing: "bg-status-missing",
  unverified: "bg-status-unverifiable",
};

export default function ReviewScreen({
  requestText,
  analysis,
  onUpdateItem,
  onContinue,
  onEditRequest,
}: Props) {
  const sortedItems = useMemo(
    () => [...analysis.items].sort((a, b) => a.priority - b.priority),
    [analysis.items]
  );

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl text-navy sm:text-4xl">Review the analysis</h2>
          <p className="mt-2 max-w-xl leading-relaxed text-navy-muted">
            Only what the client actually said counts as agreed. Anything vague, missing or
            unverified is marked for a conversation, never treated as a decision.
          </p>
        </div>
        <button
          type="button"
          onClick={onEditRequest}
          className="rounded-md border border-cream-line bg-cream-card px-4 py-2 text-sm text-navy shadow-sm transition-colors hover:border-teal focus-ring"
        >
          Edit request
        </button>
      </div>

      {analysis.needsExpertReview && (
        <div
          role="alert"
          className="mt-6 rounded-md border border-status-unclear/50 bg-status-unclear/10 px-4 py-3"
        >
          <p className="font-serif text-base font-semibold text-navy">Needs expert review</p>
          <p className="mt-1 text-sm leading-relaxed text-navy-muted">
            {analysis.expertReviewNote ??
              "This work touches regulated or safety-critical ground; a qualified professional should review it."}
          </p>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="original-heading">
          <h3 id="original-heading" className="font-serif text-lg text-navy">
            Original request
          </h3>
          <p className="mt-3 whitespace-pre-wrap rounded-md border border-cream-line bg-cream-card p-4 text-sm leading-relaxed text-navy">
            <HighlightedRequest text={requestText} items={analysis.items} />
          </p>
        </section>

        <section aria-labelledby="items-heading">
          <h3 id="items-heading" className="font-serif text-lg text-navy">
            Decisions in this job
          </h3>
          <ul className="mt-3 space-y-3">
            {sortedItems.map((item) => (
              <DecisionCard key={item.id} item={item} onUpdate={onUpdateItem} />
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-10 flex justify-end">
        <button
          type="button"
          onClick={onContinue}
          className="rounded-md bg-teal px-6 py-3 text-base font-medium text-white shadow-sm transition-colors hover:bg-teal-soft focus-ring"
        >
          Continue to outputs
        </button>
      </div>
    </div>
  );
}

function HighlightedRequest({
  text,
  items,
}: {
  text: string;
  items: DecisionItem[];
}) {
  if (!text) return null;

  const ranges = items
    .filter((i) => i.quoteStart !== null && i.quoteEnd !== null)
    .map((i) => ({ start: i.quoteStart as number, end: i.quoteEnd as number, id: i.id }))
    .sort((a, b) => a.start - b.start);

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  ranges.forEach((r, idx) => {
    if (r.start < cursor) return;
    if (r.start > cursor) parts.push(<span key={`t${idx}`}>{text.slice(cursor, r.start)}</span>);
    parts.push(
      <mark
        key={`m${idx}`}
        className="rounded-sm bg-teal-wash px-0.5 text-navy"
        data-quote-for={r.id}
      >
        {text.slice(r.start, r.end)}
      </mark>
    );
    cursor = r.end;
  });
  if (cursor < text.length) parts.push(<span key="tail">{text.slice(cursor)}</span>);

  return <>{parts}</>;
}

function DecisionCard({
  item,
  onUpdate,
}: {
  item: DecisionItem;
  onUpdate: (id: string, patch: Partial<DecisionItem>) => void;
}) {
  const statusLabel = STATUS_LABEL[item.status];
  const dot = STATUS_COLOR[item.status];

  return (
    <li className="rounded-md border border-cream-line bg-cream-card p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full ${dot}`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium text-navy">{item.label}</p>
            <span className="text-xs font-medium uppercase tracking-wide text-navy-faint">
              {statusLabel}
            </span>
          </div>

          <p className="mt-1 text-sm leading-relaxed text-navy-muted">{item.why}</p>

          {item.status === "unverified" && (
            <p className="mt-2 rounded border border-status-unverifiable/40 bg-status-unverifiable/10 px-2 py-1 text-xs text-navy-muted">
              Could not verify this quote in the original text. Excluded from the brief and
              checklist.
            </p>
          )}

          {item.quote && item.status !== "unverified" && (
            <blockquote className="mt-2 border-l-2 border-teal pl-3 font-serif text-sm italic text-navy">
              “{item.quote}”
            </blockquote>
          )}

          {item.handling === "ask" && item.question && item.status !== "unverified" && (
            <p className="mt-2 text-sm text-navy">
              <span className="font-medium">Follow-up:</span> {item.question}
            </p>
          )}

          {item.handling === "suggest_default" && item.suggestedDefault && item.status !== "unverified" && (
            <div className="mt-3">
              <p className="text-sm text-navy">
                <span className="font-medium">Suggested default:</span> {item.suggestedDefault}
              </p>
              {item.decision === "rejected" ? (
                <p className="mt-2 text-xs text-navy-faint">
                  Rejected — this default will not appear in the brief, checklist or questions.
                </p>
              ) : (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdate(item.id, { decision: "accepted" })}
                    aria-pressed={item.decision === "accepted"}
                    className={`rounded px-3 py-1.5 text-xs font-medium transition-colors focus-ring ${
                      item.decision === "accepted"
                        ? "bg-teal text-white"
                        : "border border-cream-line bg-cream text-navy hover:border-teal"
                    }`}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdate(item.id, { decision: "rejected" })}
                    aria-pressed={item.decision === "rejected"}
                    className={`rounded px-3 py-1.5 text-xs font-medium transition-colors focus-ring ${
                      (item.decision as DecisionItem["decision"]) === "rejected"
                        ? "bg-navy text-white"
                        : "border border-cream-line bg-cream text-navy hover:border-navy"
                    }`}
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
