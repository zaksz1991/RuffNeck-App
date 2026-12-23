export interface CorrelationPair {
  colA: string;
  colB: string;
  r: number;
  strength: 'Strong positive' | 'Moderate positive' | 'Weak' | 'Moderate negative' | 'Strong negative';
}

export interface AnomalyItem {
  rowIndex: number;
  column: string;
  value: number;
  zScore: number;
  direction: 'High spike' | 'Low drop';
  severity: 'High' | 'Medium';
}

export interface ForecastSeries {
  column: string;
  slope: number;
  rSquared: number;
  trend: 'Upward' | 'Downward' | 'Flat';
  points: Array<{
    period: string;
    actual?: number;
    forecast?: number;
    lower?: number;
    upper?: number;
  }>;
}

export interface DeepAnalyticsResult {
  numericColumns: string[];
  correlations: {
    columns: string[];
    matrix: number[][];
    topPairs: CorrelationPair[];
  };
  anomalies: AnomalyItem[];
  forecasts: ForecastSeries[];
  insights: string[];
}

function toFiniteNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[,$₦€£%\s]/g, '');
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function pearsonR(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 3) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return 0;
  return Number((num / denom).toFixed(3));
}

function classifyR(r: number): CorrelationPair['strength'] {
  if (r >= 0.7) return 'Strong positive';
  if (r >= 0.35) return 'Moderate positive';
  if (r <= -0.7) return 'Strong negative';
  if (r <= -0.35) return 'Moderate negative';
  return 'Weak';
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function runDeepAnalytics(
  rows: Array<Record<string, string | number>>,
  columns?: string[],
): DeepAnalyticsResult {
  const allCols =
    columns && columns.length > 0
      ? columns
      : Array.from(new Set(rows.flatMap((r) => Object.keys(r))));

  // Identify numeric columns (>= 60% valid numeric values)
  const numericColumns: string[] = [];
  const colSeries = new Map<string, Array<number | null>>();

  for (const col of allCols) {
    const series = rows.map((r) => toFiniteNumber(r[col]));
    const validCount = series.filter((v): v is number => v !== null).length;
    if (rows.length >= 3 && validCount >= Math.max(3, Math.floor(rows.length * 0.6))) {
      numericColumns.push(col);
      colSeries.set(col, series);
    }
  }

  const cappedCols = numericColumns.slice(0, 8);

  // 1. Pearson Correlation Matrix
  const matrix: number[][] = [];
  const topPairs: CorrelationPair[] = [];

  for (let i = 0; i < cappedCols.length; i++) {
    const rowArr: number[] = [];
    for (let j = 0; j < cappedCols.length; j++) {
      if (i === j) {
        rowArr.push(1);
        continue;
      }
      const sA = colSeries.get(cappedCols[i]) || [];
      const sB = colSeries.get(cappedCols[j]) || [];
      const xs: number[] = [];
      const ys: number[] = [];
      for (let k = 0; k < rows.length; k++) {
        const a = sA[k];
        const b = sB[k];
        if (a !== null && b !== null) {
          xs.push(a);
          ys.push(b);
        }
      }
      const r = pearsonR(xs, ys);
      rowArr.push(r);
      if (i < j && Math.abs(r) >= 0.3) {
        topPairs.push({
          colA: cappedCols[i],
          colB: cappedCols[j],
          r,
          strength: classifyR(r),
        });
      }
    }
    matrix.push(rowArr);
  }
  topPairs.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));

  // 2. Anomaly / Outlier Detection (IQR + z-score)
  const anomalies: AnomalyItem[] = [];
  for (const col of cappedCols) {
    const series = colSeries.get(col) || [];
    const valid = series.filter((v): v is number => v !== null);
    if (valid.length < 5) continue;
    const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
    const variance = valid.reduce((a, b) => a + (b - mean) ** 2, 0) / valid.length;
    const std = Math.sqrt(variance);
    if (std === 0) continue;

    const sorted = [...valid].sort((a, b) => a - b);
    const q1 = quantile(sorted, 0.25);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    const loFence = q1 - 1.5 * iqr;
    const hiFence = q3 + 1.5 * iqr;

    for (let idx = 0; idx < series.length; idx++) {
      const val = series[idx];
      if (val === null) continue;
      const z = (val - mean) / std;
      const isOutlier = Math.abs(z) >= 2.2 || (iqr > 0 && (val < loFence || val > hiFence));
      if (isOutlier && Math.abs(z) >= 1.8) {
        anomalies.push({
          rowIndex: idx + 1,
          column: col,
          value: Number(val.toFixed(2)),
          zScore: Number(z.toFixed(2)),
          direction: val >= mean ? 'High spike' : 'Low drop',
          severity: Math.abs(z) >= 3 ? 'High' : 'Medium',
        });
      }
    }
  }
  anomalies.sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));

  // 3. Linear Trend Regression + 3-Period Forecast (top 2 numeric series)
  const forecasts: ForecastSeries[] = [];
  for (const col of cappedCols.slice(0, 2)) {
    const series = (colSeries.get(col) || []).filter((v): v is number => v !== null);
    if (series.length < 4) continue;
    // Use up to last 24 observations for clean readability
    const trimmed = series.slice(-24);
    const n = trimmed.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += trimmed[i];
      sumXY += i * trimmed[i];
      sumXX += i * i;
    }
    const denom = n * sumXX - sumX * sumX;
    if (denom === 0) continue;
    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;

    const meanY = sumY / n;
    let ssTot = 0;
    let ssRes = 0;
    for (let i = 0; i < n; i++) {
      const pred = intercept + slope * i;
      ssTot += (trimmed[i] - meanY) ** 2;
      ssRes += (trimmed[i] - pred) ** 2;
    }
    const rSquared = ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;
    const residualStd = n > 2 ? Math.sqrt(ssRes / (n - 2)) : 0;
    const relSlope = meanY !== 0 ? slope / Math.abs(meanY) : 0;
    const trend: ForecastSeries['trend'] =
      relSlope > 0.01 ? 'Upward' : relSlope < -0.01 ? 'Downward' : 'Flat';

    const points: ForecastSeries['points'] = trimmed.map((val, idx) => ({
      period: `P${idx + 1}`,
      actual: Number(val.toFixed(2)),
    }));
    for (let step = 1; step <= 3; step++) {
      const x = n - 1 + step;
      const pred = intercept + slope * x;
      const band = residualStd * (1.28 + step * 0.25);
      points.push({
        period: `F+${step}`,
        forecast: Number(pred.toFixed(2)),
        lower: Number((pred - band).toFixed(2)),
        upper: Number((pred + band).toFixed(2)),
      });
    }
    forecasts.push({
      column: col,
      slope: Number(slope.toFixed(3)),
      rSquared: Number(rSquared.toFixed(3)),
      trend,
      points,
    });
  }

  // 4. Plain-English Key Insights
  const insights: string[] = [];
  if (topPairs.length > 0) {
    const top = topPairs[0];
    insights.push(
      `Strongest relationship: "${top.colA}" and "${top.colB}" show a ${top.strength.toLowerCase()} correlation (r = ${top.r}).`,
    );
  }
  if (anomalies.length > 0) {
    insights.push(
      `Detected ${anomalies.length} statistical outlier${anomalies.length === 1 ? '' : 's'} — top alert is Row #${anomalies[0].rowIndex} in "${anomalies[0].column}" (${anomalies[0].direction}, z = ${anomalies[0].zScore}).`,
    );
  } else if (cappedCols.length > 0) {
    insights.push('No extreme statistical outliers detected across the numeric columns.');
  }
  if (forecasts.length > 0) {
    const f = forecasts[0];
    const nextPoint = f.points.find((p) => p.forecast !== undefined);
    if (nextPoint) {
      insights.push(
        `"${f.column}" tracks ${f.trend.toLowerCase()} (R² = ${f.rSquared}); next-period linear forecast is ${nextPoint.forecast} (${nextPoint.lower} to ${nextPoint.upper}).`,
      );
    }
  }
  if (insights.length === 0) {
    insights.push('Upload a sheet with at least 4 rows of numeric metrics to compute correlations, anomalies, and forecasts.');
  }

  return {
    numericColumns: cappedCols,
    correlations: {
      columns: cappedCols,
      matrix,
      topPairs: topPairs.slice(0, 8),
    },
    anomalies: anomalies.slice(0, 15),
    forecasts,
    insights,
  };
}
