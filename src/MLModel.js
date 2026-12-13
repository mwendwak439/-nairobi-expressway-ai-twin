// Educational ML models trained on deterministic synthetic examples.
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function solveLinearSystem(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const div = M[col][col] || 1e-9;
    for (let c = col; c <= n; c++) M[col][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let c = col; c <= n; c++) M[r][c] -= factor * M[col][c];
    }
  }
  return M.map(row => row[n]);
}


export class PolynomialRegression {
  constructor() {
    // Synthetic training examples for the congestion model.
    const samples = Array.from({ length: 21 }, (_, i) => {
      const x = i * 5;

      // Higher traffic density produces higher congestion.
      const y = 0.2 * x + 0.008 * x * x;

      return { x: x / 100, y };
    });

    // Use normalized input values for numerical stability.
    const X = samples.map(s => [1, s.x, s.x * s.x]);
    const y = samples.map(s => s.y);

    const XtX = Array.from({ length: 3 }, (_, r) =>
      Array.from({ length: 3 }, (_, c) =>
        X.reduce((sum, row) => sum + row[r] * row[c], 0)
      )
    );

    const Xty = Array.from({ length: 3 }, (_, r) =>
      X.reduce((sum, row, i) => sum + row[r] * y[i], 0)
    );

    this.coefficients = solveLinearSystem(XtX, Xty);
  }

  predict(x) {
    const [b0, b1, b2] = this.coefficients;

    const normalizedX = x / 100;

    return clamp(
      b0 + b1 * normalizedX + b2 * normalizedX * normalizedX,
      0,
      100
    );
  }
}


export class KNNClassifier {
  constructor() {
    this.samples = [];
    // Create a small, deterministic synthetic dataset.
    for (let axle = 5; axle <= 60; axle += 5) {
      for (let vibration = 0; vibration <= 100; vibration += 20) {
        const score = 0.85 * axle + 0.32 * vibration;
        const label = score >= 75 ? "HIGH" : score >= 43 ? "MEDIUM" : "LOW";
        this.samples.push({x:[axle / 60, vibration / 100], label, score});
      }
    }
  }
  predict(axle, vibration, k = 5) {
    const point = [axle / 60, vibration / 100];
    const nearest = this.samples.map(s => ({
      label:s.label, score:s.score,
      distance:Math.hypot(point[0]-s.x[0], point[1]-s.x[1])
    })).sort((a,b)=>a.distance-b.distance).slice(0,k);
    const votes = {LOW:0, MEDIUM:0, HIGH:0};
    nearest.forEach(s => votes[s.label]++);
    const label = Object.entries(votes).sort((a,b)=>b[1]-a[1])[0][0];
   return {
  label,
  confidence: votes[label] / nearest.length,
  nearest
};
  }
}

export function estimateStressScore(axle, vibration, wind, anomaly) {
  return clamp(0.65 * (axle / 60 * 100) + 0.28 * vibration + 0.12 * wind + (anomaly ? 28 : 0), 0, 100);
}
