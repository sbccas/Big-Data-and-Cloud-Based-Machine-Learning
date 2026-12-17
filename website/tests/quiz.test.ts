import { describe, expect, it } from "vitest";
import { loadUnitQuiz } from "../src/lib/contentLoader";
import {
  evaluateQuizByOptionIds,
  getCanonicalOptionId,
  getDisplayOptions,
  sampleMixedQuestions,
  type McqQuestion,
} from "../src/lib/quiz";

describe("D3: MCQ audit metrics, deterministic shuffling & mixed-unit sampling", () => {
  it("confirms all 162 MCQs have near-balanced answer positions and valid metadata", () => {
    const countsByUnit: Record<number, number> = {};
    for (const unit of [1, 2, 3, 4]) {
      const bank = loadUnitQuiz(unit, "review")!;
      expect(bank).not.toBeNull();
      countsByUnit[unit] = bank.questions.length;

      const dist = [0, 0, 0, 0];
      for (const q of bank.questions) {
        expect(q.options).toHaveLength(4);
        expect(q.explanation.length).toBeGreaterThan(15);
        dist[q.correctIndex] += 1;
      }
      for (const count of dist) {
        expect(count).toBeGreaterThanOrEqual(9);
        expect(count).toBeLessThanOrEqual(12);
      }
    }
    expect(countsByUnit).toEqual({ 1: 42, 2: 40, 3: 40, 4: 40 });
  });

  it("shuffles answer positions deterministically while grading strictly via stable option IDs", () => {
    const all = [1, 2, 3, 4].flatMap(
      (u) => loadUnitQuiz(u, "review")!.questions,
    );
    const subset: McqQuestion[] = all.slice(0, 20);

    let shiftedCount = 0;
    const selectedByOptionId: Record<string, string> = {};
    for (const q of subset) {
      const shuffled = getDisplayOptions(q, true, 9091);
      expect(shuffled).toHaveLength(4);
      const texts = new Set(shuffled.map((o) => o.text));
      expect(texts.size).toBe(4);
      const newCorrectPos = shuffled.findIndex(
        (o) => o.canonicalIndex === q.correctIndex,
      );
      expect(newCorrectPos).toBeGreaterThanOrEqual(0);
      expect(shuffled[newCorrectPos].text).toBe(q.options[q.correctIndex]);
      if (newCorrectPos !== q.correctIndex) shiftedCount += 1;
      selectedByOptionId[q.id] = getCanonicalOptionId(q.id, q.correctIndex);
    }

    expect(shiftedCount).toBeGreaterThan(5);
    const res = evaluateQuizByOptionIds(subset, selectedByOptionId);
    expect(res.score).toBe(20);
    expect(res.percentage).toBe(100);
  });

  it("samples mixed-unit quizzes reproducibly with balanced unit coverage", () => {
    const all = [1, 2, 3, 4].flatMap(
      (u) => loadUnitQuiz(u, "review")!.questions,
    );
    const sampleA = sampleMixedQuestions(all, { count: 40, seed: 2026 });
    const sampleB = sampleMixedQuestions(all, { count: 40, seed: 2026 });
    expect(sampleA.map((q) => q.id)).toEqual(sampleB.map((q) => q.id));
    expect(sampleA).toHaveLength(40);

    const perUnit = [1, 2, 3, 4].map(
      (u) => sampleA.filter((q) => q.unit === u).length,
    );
    expect(perUnit).toEqual([10, 10, 10, 10]);

    const analytical = sampleMixedQuestions(all, {
      difficulty: "analytical",
      count: 20,
      seed: 42,
    });
    expect(analytical.every((q) => q.difficulty === "analytical")).toBe(true);
    expect(analytical).toHaveLength(20);
  });
});
