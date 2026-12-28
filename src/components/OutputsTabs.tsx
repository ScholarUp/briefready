import { useState } from "react";
import type { GeneratedOutputs } from "../shared/outputs";

interface Props {
  outputs: GeneratedOutputs;
  onBack: () => void;
}

type Tab = "brief" | "checklist" | "questions";

const TABS: { id: Tab; label: string }[] = [
  { id: "brief", label: "Brief" },
  { id: "checklist", label: "Checklist" },
  { id: "questions", label: "Questions" },
];

export default function OutputsTabs({ outputs, onBack }: Props) {
  const [tab, setTab] = useState<Tab>("brief");

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl text-navy sm:text-4xl">Outputs</h2>
          <p className="mt-2 max-w-xl leading-relaxed text-navy-muted">
            Edit anything before you send it. Unresolved points read “To be confirmed” rather
            than being filled in.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border border-cream-line bg-cream-card px-4 py-2 text-sm text-navy shadow-sm transition-colors hover:border-teal focus-ring"
        >
          Back to review
        </button>
      </div>

      <div role="tablist" aria-label="Output sections" className="mt-8 flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            id={`tab-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors focus-ring ${
              tab === t.id
                ? "bg-navy text-white"
                : "border border-cream-line bg-cream-card text-navy hover:border-teal"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === "brief" && <BriefPanel outputs={outputs} />}
        {tab === "checklist" && <ChecklistPanel outputs={outputs} />}
        {tab === "questions" && <QuestionsPanel outputs={outputs} />}
      </div>
    </div>
  );
}

function CopyButton({ getText, label }: { getText: () => string; label: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(getText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="rounded border border-cream-line bg-cream-card px-3 py-1.5 text-xs font-medium text-navy transition-colors hover:border-teal focus-ring"
    >
      {copied ? "Copied" : `Copy ${label}`}
    </button>
  );
}

function BriefPanel({ outputs }: { outputs: GeneratedOutputs }) {
  const [sections, setSections] = useState(outputs.brief);
  const [removed, setRemoved] = useState<Record<number, boolean>>({});

  const visible = sections
    .map((s, i) => ({ ...s, index: i }))
    .filter((s) => !removed[s.index]);

  const asText = () =>
    visible
      .map(
        (s) =>
          `${s.heading}\n${s.lines
            .filter((l) => l.trim().length > 0)
            .map((l) => `- ${l}`)
            .join("\n")}`
      )
      .join("\n\n");

  return (
    <section role="tabpanel" id="panel-brief" aria-labelledby="tab-brief">
      <div className="flex justify-end">
        <CopyButton getText={asText} label="brief" />
      </div>
      <div className="mt-4 space-y-6">
        {visible.map((section) => (
          <div key={section.index} className="rounded-md border border-cream-line bg-cream-card p-4 shadow-sm">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-serif text-lg text-navy">{section.heading}</h3>
              <button
                type="button"
                onClick={() => setRemoved((p) => ({ ...p, [section.index]: true }))}
                className="text-xs text-navy-faint underline hover:text-navy focus-ring"
              >
                Remove section
              </button>
            </div>
            <ul className="mt-2 space-y-2">
              {section.lines.map((line, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <EditableLine
                    value={line}
                    onChange={(v) =>
                      setSections((prev) =>
                        prev.map((s, si) =>
                          si === section.index
                            ? { ...s, lines: s.lines.map((l, li) => (li === idx ? v : l)) }
                            : s
                        )
                      )
                    }
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSections((prev) =>
                        prev.map((s, si) =>
                          si === section.index
                            ? { ...s, lines: s.lines.filter((_, li) => li !== idx) }
                            : s
                        )
                      )
                    }
                    aria-label={`Remove line: ${line}`}
                    className="mt-1 text-xs text-navy-faint underline hover:text-navy focus-ring"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function ChecklistPanel({ outputs }: { outputs: GeneratedOutputs }) {
  const [entries, setEntries] = useState(outputs.checklist);

  const asText = () =>
    entries.map((e, i) => `${i + 1}. ${e.text}`).join("\n");

  return (
    <section role="tabpanel" id="panel-checklist" aria-labelledby="tab-checklist">
      <div className="flex justify-end">
        <CopyButton getText={asText} label="checklist" />
      </div>
      <ol className="mt-4 space-y-2">
        {entries.map((entry, idx) => (
          <li
            key={`${entry.id}-${idx}`}
            className="flex items-start gap-3 rounded-md border border-cream-line bg-cream-card p-3 shadow-sm"
          >
            <input
              type="checkbox"
              className="mt-1.5 h-4 w-4 accent-teal focus-ring"
              aria-label={`Done: ${entry.text}`}
            />
            <div className="min-w-0 flex-1">
              <EditableLine
                value={entry.text}
                onChange={(v) =>
                  setEntries((prev) =>
                    prev.map((e, i) => (i === idx ? { ...e, text: v } : e))
                  )
                }
              />
              {entry.source === "unresolved" && (
                <p className="mt-1 text-xs text-status-unclear">Still open — confirm with the client.</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setEntries((prev) => prev.filter((_, i) => i !== idx))}
              aria-label={`Remove item: ${entry.text}`}
              className="mt-1 text-xs text-navy-faint underline hover:text-navy focus-ring"
            >
              Remove
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

function QuestionsPanel({ outputs }: { outputs: GeneratedOutputs }) {
  const [questions, setQuestions] = useState(outputs.questions);

  const asText = () => questions.map((q, i) => `${i + 1}. ${q}`).join("\n");

  return (
    <section role="tabpanel" id="panel-questions" aria-labelledby="tab-questions">
      <div className="flex justify-end">
        <CopyButton getText={asText} label="questions" />
      </div>
      {questions.length === 0 ? (
        <p className="mt-4 rounded-md border border-cream-line bg-cream-card p-4 text-sm text-navy-muted">
          No follow-up questions — everything important was either confirmed or already agreed.
        </p>
      ) : (
        <ol className="mt-4 space-y-2">
          {questions.map((q, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 rounded-md border border-cream-line bg-cream-card p-3 shadow-sm"
            >
              <span className="mt-1 text-sm font-medium text-navy-faint">{idx + 1}.</span>
              <div className="min-w-0 flex-1">
                <EditableLine
                  value={q}
                  onChange={(v) =>
                    setQuestions((prev) => prev.map((item, i) => (i === idx ? v : item)))
                  }
                />
              </div>
              <button
                type="button"
                onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                aria-label={`Remove question: ${q}`}
                className="mt-1 text-xs text-navy-faint underline hover:text-navy focus-ring"
              >
                Remove
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function EditableLine({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Editable line"
      className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-sm leading-relaxed text-navy transition-colors hover:border-cream-line focus:border-teal focus:bg-cream focus:outline-none"
    />
  );
}
