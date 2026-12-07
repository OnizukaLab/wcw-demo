import { useEffect, useRef, useState } from 'react';
import type { DuckDBHandle } from './useDuckDB';
import { buildRowCountCutPoints, buildBatchCountQuery, parseBatchCountResult } from '../lib/rowCounts';

const DEBOUNCE_MS = 400;

/**
 * Wvlet コードの各データフロー段階（行）までの累積行数を DuckDB に問い合わせる。
 * 編集のたびにデバウンスし、カット点をまとめて1クエリでバッチ実行する。
 */
export function useRowCounts(code: string, duckdb: DuckDBHandle, enabled: boolean): Map<number, number> | null {
  const [counts, setCounts] = useState<Map<number, number> | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const myRequestId = ++requestIdRef.current;

    if (!enabled || !duckdb.ready || !code.trim()) {
      timerRef.current = setTimeout(() => {
        if (requestIdRef.current === myRequestId) setCounts(null);
      }, 0);
      return () => {
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    }

    timerRef.current = setTimeout(async () => {
      const points = buildRowCountCutPoints(code);
      if (points.length === 0) {
        if (requestIdRef.current === myRequestId) setCounts(null);
        return;
      }
      try {
        const { rows } = await duckdb.query(buildBatchCountQuery(points));
        if (requestIdRef.current === myRequestId) {
          setCounts(parseBatchCountResult(rows, points));
        }
      } catch {
        // 未ロードのテーブルを参照する等でバッチクエリ全体が失敗した場合は
        // 件数を表示しない（クラッシュさせない）
        if (requestIdRef.current === myRequestId) setCounts(null);
      }
    }, DEBOUNCE_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, enabled, duckdb.ready, duckdb.query]);

  return counts;
}
