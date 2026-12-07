import type { CoreMetrics } from '../../types/metrics';

// Python実装 (core_metrics.py) と同じ重み
const DEFAULT_WEIGHTS = {
  DRY: 0.18,
  SN: 0.22,
  SSOA: 0.25,
  JI: 0.22,
  PR: 0.13,
};

/**
 * R_core = Σ(weight_i × metric_i)
 */
export function calculateRCore(
  metrics: Omit<CoreMetrics, 'R_core'>,
  weights: Partial<Record<string, number>> = {}
): number {
  const w = { ...DEFAULT_WEIGHTS, ...weights };
  const rcore =
    metrics.DRY * w.DRY +
    metrics.SN * w.SN +
    metrics.SSOA * w.SSOA +
    metrics.JI * w.JI +
    metrics.PR * w.PR;
  return Math.max(0, Math.min(1, rcore));
}
