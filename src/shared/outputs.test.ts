import { describe, it, expect } from "vitest";
import { comparisonSchema, type Comparison } from "./schemas";
import { processAnalysis, generateOutputs, MAX_QUESTIONS } from "./outputs";

const REQUEST =
  "We need a 30-second promo video for our vitamin C serum launch on Instagram and TikTok. Bright, fresh look. Draft within two weeks. Budget around $800.";

function makeComparison(overrides: Partial<Comparison> = {}): Comparison {
  return comparisonSchema.parse({
    needsExpertReview: false,
    expertReviewNote: null,
    items: [
      {
        id: "length",
        label: "Video length",
        status: "confirmed",
        quote: "30-second promo video",
        why: "Client stated the length",
        handling: "none",
        question: null,
        suggestedDefault: null,
        priority: 1,
      },
      {
        id: "platforms",
        label: "Platforms",
        status: "confirmed",
        quote: "Instagram and TikTok",
        why: "Client listed the platforms",
        handling: "none",
        question: null,
        suggestedDefault: null,
        priority: 2,
      },
      {
        id: "style",
        label: "Visual style",
        status: "unclear",
        quote: "Bright, fresh look",
        why: "Vague enough to need a conversation",
        handling: "ask",
        question: "What does 'bright and fresh' mean to you in practice?",
        suggestedDefault: null,
        priority: 3,
      },
      {
        id: "music",
        label: "Music licensing",
        status: "missing",
        quote: null,
        why: "Not mentioned but needed for a promo video",
        handling: "suggest_default",
        question: null,
        suggestedDefault: "Use royalty-free library music",
        priority: 4,
      },
      {
        id: "seo",
        label: "SEO keywords",
        status: "missing",
        quote: null,
        why: "Not relevant to a short-form video",
        handling: "leave_out",
        question: null,
        suggestedDefault: null,
        priority: 5,
      },
    ],
    ...overrides,
  });
}

describe("processAnalysis", () => {
  it("keeps confirmed items with verified quotes", () => {
    const result = processAnalysis(REQUEST, makeComparison());
    const length = result.items.find((i) => i.id === "length");
    expect(length?.status).toBe("confirmed");
    expect(length?.quoteStart).not.toBeNull();
    expect(REQUEST.slice(length!.quoteStart!, length!.quoteEnd!)).toBe("30-second promo video");
  });

  it("marks items with altered quotes as unverifiable and excludes them", () => {
    const comparison = makeComparison();
    (comparison.items[0] as { quote: string }).quote =
      "30-second promo video for our vitamin C serum launch next spring";
    const result = processAnalysis(REQUEST, comparison);
    expect(result.items.find((i) => i.id === "length")).toBeUndefined();
    expect(result.unverifiedIds).toContain("length");
  });

  it("never lets an unverified item reach the outputs", () => {
    const comparison = makeComparison();
    (comparison.items[1] as { quote: string }).quote = "Instagram, TikTok and LinkedIn";
    const outputs = generateOutputs(processAnalysis(REQUEST, comparison));
    const allText = JSON.stringify(outputs);
    expect(allText).not.toContain("LinkedIn");
  });

  it("treats unclear items with verified quotes as unresolved in outputs", () => {
    const result = processAnalysis(REQUEST, makeComparison());
    const outputs = generateOutputs(result);
    const open = outputs.brief.find((s) => s.heading === "To be confirmed");
    expect(open?.lines.join(" ")).toContain("Visual style");
  });
});

describe("question limit", () => {
  it("caps questions at 7 and drops duplicates", () => {
    const items = Array.from({ length: 10 }, (_, i) => ({
      id: `q${i}`,
      label: `Decision ${i}`,
      status: "missing" as const,
      quote: null,
      why: "Not stated",
      handling: "ask" as const,
      question: i < 8 ? "Same repeated question" : `Unique question ${i}`,
      suggestedDefault: null,
      priority: i + 1,
    }));
    const comparison = comparisonSchema.parse({
      needsExpertReview: false,
      expertReviewNote: null,
      items,
    });
    const outputs = generateOutputs(processAnalysis(REQUEST, comparison));
    expect(outputs.questions.length).toBeLessThanOrEqual(MAX_QUESTIONS);
    expect(new Set(outputs.questions).size).toBe(outputs.questions.length);
  });
});

describe("rejected defaults stay out of outputs", () => {
  it("excludes a rejected suggested default from brief, checklist and questions", () => {
    const processed = processAnalysis(REQUEST, makeComparison());
    const music = processed.items.find((i) => i.id === "music");
    music!.decision = "rejected";
    const outputs = generateOutputs(processed);

    const all = JSON.stringify(outputs);
    expect(all).not.toContain("royalty-free library music");
    expect(outputs.checklist.find((c) => c.id === "music")).toBeUndefined();
  });

  it("includes an accepted suggested default in the checklist", () => {
    const processed = processAnalysis(REQUEST, makeComparison());
    const music = processed.items.find((i) => i.id === "music");
    music!.decision = "accepted";
    const outputs = generateOutputs(processed);
    expect(outputs.checklist.find((c) => c.id === "music")?.text).toBe(
      "Use royalty-free library music"
    );
  });

  it("leaves leave_out items out of the outputs entirely", () => {
    const outputs = generateOutputs(processAnalysis(REQUEST, makeComparison()));
    expect(JSON.stringify(outputs)).not.toContain("SEO keywords");
  });
});
