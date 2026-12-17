import { describe, expect, it } from "vitest";
import {
  PROGRESS_SCHEMA_VERSION,
  PROGRESS_STORAGE_KEY,
  computePassportBadges,
  createEmptyProgress,
  exportProgressJson,
  importProgressJson,
  loadProgress,
  recordQuizAttempt,
  resetProgress,
  toggleItemCompletion,
} from "../src/lib/progress";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("progress persistence, backward compatibility, and corruption recovery", () => {
  it("initializes empty progress when storage is missing", () => {
    const storage = createMemoryStorage();
    const res = loadProgress(storage);
    expect(res.recoveredFromCorruption).toBe(false);
    expect(res.state.version).toBe(PROGRESS_SCHEMA_VERSION);
    expect(res.state.completedLessons).toEqual([]);
    expect(res.state.completedMiniProjects).toEqual([]);
  });

  it("preserves Batch A v1 payloads missing completedMiniProjects field", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        completedLessons: ["1.1", "1.2"],
        completedLabs: ["L01"],
        completedPracticals: ["P01"],
        completedNotebooks: ["NB01"],
        quizAttempts: {
          "unit-1-quiz": {
            quizId: "unit-1-quiz",
            score: 38,
            total: 42,
            percentage: 90,
            completedAt: "2026-12-13T05:00:00.000Z",
          },
        },
        updatedAt: "2026-12-13T05:00:00.000Z",
      }),
    );
    const res = loadProgress(storage);
    expect(res.recoveredFromCorruption).toBe(false);
    expect(res.migratedFromV1).toBe(true);
    expect(res.state.version).toBe(PROGRESS_SCHEMA_VERSION);
    expect(res.state.migratedFromVersion).toBe(1);
    expect(res.state.completedLessons).toEqual(["1.1", "1.2"]);
    expect(res.state.completedMiniProjects).toEqual([]);
    expect(res.state.quizAttempts["unit-1-quiz"].percentage).toBe(90);
    expect(res.state.quizAttempts["unit-1-quiz"].answerFormat).toBe(
      "legacy_aggregate",
    );
    expect(res.state.quizHistory).toHaveLength(1);
    // Subsequent load does not re-trigger v1 migration flag
    expect(loadProgress(storage).migratedFromV1).toBeUndefined();
  });

  it("recovers gracefully from corrupted JSON in LocalStorage", () => {
    const storage = createMemoryStorage();
    storage.setItem(PROGRESS_STORAGE_KEY, "{not-valid-json");
    const res = loadProgress(storage);
    expect(res.recoveredFromCorruption).toBe(true);
    expect(res.state.version).toBe(PROGRESS_SCHEMA_VERSION);
    expect(res.state.completedLessons).toEqual([]);
  });

  it("recovers from invalid schema version", () => {
    const storage = createMemoryStorage();
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ version: 99 }));
    const res = loadProgress(storage);
    expect(res.recoveredFromCorruption).toBe(true);
  });

  it("persists Unit 1–4 lessons, labs, quizzes, projects/capstone, and unlocks all 16 Passport badges", () => {
    const storage = createMemoryStorage();
    for (const l of [
      "1.1",
      "1.2",
      "1.3",
      "1.4",
      "2.1",
      "2.2",
      "2.3",
      "2.4",
      "3.1",
      "3.2",
      "3.3",
      "3.4",
      "4.1",
      "4.2",
      "4.3",
      "4.4",
    ]) {
      toggleItemCompletion("completedLessons", l, true, storage);
    }
    for (let i = 1; i <= 12; i += 1) {
      toggleItemCompletion(
        "completedLabs",
        `L${String(i).padStart(2, "0")}`,
        true,
        storage,
      );
    }
    for (const mp of ["MP01", "MP02", "MP03", "CAPSTONE"]) {
      toggleItemCompletion("completedMiniProjects", mp, true, storage);
    }
    recordQuizAttempt({ quizId: "unit-1-quiz", score: 34, total: 42 }, storage);
    recordQuizAttempt({ quizId: "unit-2-quiz", score: 35, total: 40 }, storage);
    recordQuizAttempt({ quizId: "unit-3-quiz", score: 36, total: 40 }, storage);
    recordQuizAttempt({ quizId: "unit-4-quiz", score: 37, total: 40 }, storage);

    const { state } = loadProgress(storage);
    const badges = computePassportBadges(state);
    expect(badges).toHaveLength(19);
    expect(badges.every((b) => b.earned)).toBe(true);
  });

  it("validates export and import JSON", () => {
    const storage = createMemoryStorage();
    toggleItemCompletion("completedLessons", "2.1", true, storage);
    const exported = exportProgressJson(storage);

    const freshStorage = createMemoryStorage();
    const imported = importProgressJson(exported, freshStorage);
    expect(imported.ok).toBe(true);
    expect(loadProgress(freshStorage).state.completedLessons).toEqual(["2.1"]);

    const bad = importProgressJson('{"bad":true}', freshStorage);
    expect(bad.ok).toBe(false);

    const reset = resetProgress(freshStorage);
    expect(reset.completedLessons).toEqual([]);
    expect(createEmptyProgress().version).toBe(2);
  });

  it("preserves legacy v1 scores strictly as aggregate without reconstructing or falsifying per-question answers", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        completedLessons: ["1.1"],
        quizAttempts: {
          "unit-2-quiz": {
            quizId: "unit-2-quiz",
            score: 35,
            total: 40,
            percentage: 88,
            completedAt: "2026-12-13T10:00:00.000Z",
          },
        },
        updatedAt: "2026-12-13T10:00:00.000Z",
      }),
    );
    const loaded = loadProgress(storage);
    const u2Attempt = loaded.state.quizAttempts["unit-2-quiz"];
    expect(u2Attempt.score).toBe(35);
    expect(u2Attempt.total).toBe(40);
    expect(u2Attempt.percentage).toBe(88);
    expect(u2Attempt.answerFormat).toBe("legacy_aggregate");
    expect(u2Attempt.incorrectQuestionIds).toBeUndefined();
    expect(u2Attempt.incorrectSubtopics).toBeUndefined();
  });
});
