import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadIrisFixture } from "../src/lib/contentLoader";
import {
  predictIrisWithFixture,
  standardizeFeatures,
  validateIrisFeatures,
} from "../src/lib/irisInference";

interface ParityCase {
  sampleId: string;
  note: string;
  input: number[];
  expectedClass: string;
  expectedProbabilities: number[];
}

describe("B-03: browser Iris inference parity against Python scikit-learn fixture (131 deterministic vectors)", () => {
  const fixture = loadIrisFixture("review");
  const extendedPath = path.resolve(
    process.cwd(),
    "tests",
    "fixtures",
    "iris_extended_parity.json",
  );
  const extendedPayload = JSON.parse(fs.readFileSync(extendedPath, "utf8")) as {
    caseCount: number;
    metadata: {
      randomState: number;
      testAccuracy: number;
      classLabels: string[];
    };
    cases: ParityCase[];
  };

  it("loads verified Iris LogisticRegression fixture, metadata, and 100+ extended parity cases", () => {
    expect(fixture).not.toBeNull();
    expect(fixture!.classifier.classes).toEqual([
      "setosa",
      "versicolor",
      "virginica",
    ]);
    expect(fixture!.referenceCases).toHaveLength(11);
    expect(extendedPayload.caseCount).toBeGreaterThanOrEqual(100);
    expect(extendedPayload.cases).toHaveLength(extendedPayload.caseCount);
    expect(extendedPayload.metadata.randomState).toBe(
      fixture!.metadata.randomState,
    );
    expect(extendedPayload.metadata.testAccuracy).toBe(
      fixture!.metadata.testAccuracy,
    );
  });

  it("matches Python predict() and predict_proba() within 1e-10 across all 131 curated, test, boundary, near-tie, and extreme cases", () => {
    const allCases: ParityCase[] = [
      ...fixture!.referenceCases,
      ...extendedPayload.cases,
    ];
    expect(allCases.length).toBeGreaterThanOrEqual(111);

    let maxObservedError = 0;
    let worstSampleId = "";
    const predictedCounts: Record<string, number> = {
      setosa: 0,
      versicolor: 0,
      virginica: 0,
    };

    for (const ref of allCases) {
      const result = predictIrisWithFixture(fixture!, ref.input);
      expect(result.predictedClass).toBe(ref.expectedClass);
      predictedCounts[result.predictedClass] =
        (predictedCounts[result.predictedClass] ?? 0) + 1;
      expect(result.probabilities).toHaveLength(3);
      expect(result.probabilitySum).toBeCloseTo(1.0, 10);

      for (let i = 0; i < 3; i += 1) {
        const p = result.probabilities[i];
        expect(Number.isFinite(p)).toBe(true);
        expect(p).toBeGreaterThanOrEqual(0);
        const diff = Math.abs(p - ref.expectedProbabilities[i]);
        if (diff > maxObservedError) {
          maxObservedError = diff;
          worstSampleId = ref.sampleId;
        }
        expect(diff).toBeLessThan(1e-10);
      }
    }

    expect(predictedCounts.setosa).toBeGreaterThan(0);
    expect(predictedCounts.versicolor).toBeGreaterThan(0);
    expect(predictedCounts.virginica).toBeGreaterThan(0);
    expect(maxObservedError, `worst case ${worstSampleId}`).toBeLessThan(1e-10);
  });

  it("rejects invalid, non-finite, or non-positive feature inputs", () => {
    expect(validateIrisFeatures([5.1, 3.5, 1.4])).not.toBeNull();
    expect(validateIrisFeatures([5.1, Number.NaN, 1.4, 0.2])).not.toBeNull();
    expect(validateIrisFeatures([5.1, -3.5, 1.4, 0.2])).not.toBeNull();
    expect(validateIrisFeatures([5.1, 16.0, 1.4, 0.2])).not.toBeNull();
    expect(() =>
      predictIrisWithFixture(fixture!, [0, 3.5, 1.4, 0.2]),
    ).toThrow();
  });

  it("matches L08 StandardScaler feature scaling and zero-variance guard (ddof=0)", () => {
    // Training fixture stats verified against sklearn StandardScaler on Iris train split
    const iris07Scaled = standardizeFeatures(
      [6.2, 2.8, 4.8, 1.8],
      fixture!.preprocessing.mean,
      fixture!.preprocessing.scale,
    );
    const pred07 = predictIrisWithFixture(fixture!, [6.2, 2.8, 4.8, 1.8]);
    for (let j = 0; j < 4; j += 1) {
      expect(Math.abs(iris07Scaled[j] - pred07.scaledFeatures[j])).toBeLessThan(
        1e-12,
      );
    }
    // Zero-variance feature scaling (scale=0 -> effective divisor 1.0, finite 0.0 result)
    const zeroVar = standardizeFeatures(
      [5.0, 3.0, 1.5, 0.2],
      [5.0, 3.0, 1.5, 0.2],
      [0.0, 0.5, 0.0, 0.2],
    );
    expect(zeroVar).toEqual([0, 0, 0, 0]);
    expect(zeroVar.every((v) => Number.isFinite(v))).toBe(true);
  });
});
