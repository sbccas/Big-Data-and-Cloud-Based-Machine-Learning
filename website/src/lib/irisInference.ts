export interface IrisFixture {
  schemaVersion: string;
  metadata: {
    modelType: string;
    featureNames: string[];
    classLabels: string[];
    randomState: number;
    testAccuracy: number;
    softwareVersions: Record<string, string>;
  };
  preprocessing: {
    type: string;
    mean: number[];
    scale: number[];
  };
  classifier: {
    type: string;
    probabilityMethod: string;
    classes: string[];
    coef: number[][];
    intercept: number[];
  };
  referenceCases: Array<{
    sampleId: string;
    note: string;
    input: number[];
    expectedClass: string;
    expectedProbabilities: number[];
  }>;
}

export interface IrisPredictionResult {
  rawFeatures: number[];
  scaledFeatures: number[];
  logits: number[];
  probabilities: number[];
  predictedClass: string;
  predictedIndex: number;
  maxProbability: number;
  probabilitySum: number;
}

export function validateIrisFeatures(features: number[]): string | null {
  if (!Array.isArray(features) || features.length !== 4) {
    return "Expected exactly 4 numeric Iris features (sepal length, sepal width, petal length, petal width).";
  }
  for (let i = 0; i < features.length; i += 1) {
    const v = features[i];
    if (typeof v !== "number" || !Number.isFinite(v)) {
      return `Feature #${i + 1} must be a finite number.`;
    }
    if (v <= 0 || v > 15) {
      return `Feature #${i + 1} (${v} cm) must be strictly positive (> 0 cm and <= 15 cm).`;
    }
  }
  return null;
}

export function standardizeFeatures(
  rawFeatures: number[],
  mean: number[],
  scale: number[],
): number[] {
  return rawFeatures.map((x, idx) => {
    const s = scale[idx] === 0 ? 1 : scale[idx];
    return (x - mean[idx]) / s;
  });
}

export function predictIrisWithFixture(
  fixture: IrisFixture,
  rawFeatures: number[],
): IrisPredictionResult {
  const err = validateIrisFeatures(rawFeatures);
  if (err) {
    throw new Error(err);
  }

  const { mean, scale } = fixture.preprocessing;
  const { coef, intercept, classes } = fixture.classifier;

  // 1. StandardScaler.transform(X) -> (x - mean) / safe_scale
  const scaledFeatures = standardizeFeatures(rawFeatures, mean, scale);

  // 2. Linear decision scores (logits) = W * z + b
  const logits = coef.map((weights, clsIdx) => {
    let sum = intercept[clsIdx];
    for (let fIdx = 0; fIdx < scaledFeatures.length; fIdx += 1) {
      sum += weights[fIdx] * scaledFeatures[fIdx];
    }
    return sum;
  });

  // 3. Multinomial softmax with max-shift numerical stability
  const maxLogit = Math.max(...logits);
  const expScores = logits.map((l) => Math.exp(l - maxLogit));
  const expSum = expScores.reduce((acc, v) => acc + v, 0);
  const probabilities = expScores.map((v) => v / expSum);

  let predictedIndex = 0;
  for (let i = 1; i < probabilities.length; i += 1) {
    if (probabilities[i] > probabilities[predictedIndex]) {
      predictedIndex = i;
    }
  }

  const probabilitySum = probabilities.reduce((acc, v) => acc + v, 0);

  return {
    rawFeatures: [...rawFeatures],
    scaledFeatures,
    logits,
    probabilities,
    predictedClass: classes[predictedIndex],
    predictedIndex,
    maxProbability: probabilities[predictedIndex],
    probabilitySum,
  };
}
