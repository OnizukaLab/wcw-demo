import { wvletToSqlViaCompiler } from './wvlet';

export interface RowCountCutPoint {
  /** 1-indexed source line where this cumulative pipeline ends */
  line: number;
  /** コンパイル済みSQL（この行までの累積クエリ） */
  sql: string;
}

/**
 * Wvlet コードの各行末までの累積SQLを生成する。
 *
 * 空行・コメント行以外の全行を候補として、その行までのソースを
 * 実際にコンパイルしてみて成功したものだけを採用する。where句の複数行にまたがる
 * `and` 継続行のように、句の途中でも単独で妥当なクエリになる行は多いため、
 * 「意味のある境界だけを事前に判定する」のではなく、コンパイラに直接判定させる。
 * （例えば `where`単独の行はコンパイルに失敗するため自然にスキップされる）
 */
export function buildRowCountCutPoints(wvletCode: string): RowCountCutPoint[] {
  if (!wvletCode.trim()) return [];

  const lines = wvletCode.split('\n');
  const points: RowCountCutPoint[] = [];

  for (let line = 1; line <= lines.length; line++) {
    const content = lines[line - 1].trim();
    if (!content || content.startsWith('--')) continue;

    const prefix = lines.slice(0, line).join('\n');
    const sql = wvletToSqlViaCompiler(prefix);
    if (sql) points.push({ line, sql });
  }
  return points;
}

/** 複数カット点のSQLを1本のUNION ALLバッチクエリにまとめる（DBラウンドトリップを1回に抑える） */
export function buildBatchCountQuery(points: RowCountCutPoint[]): string {
  return points
    .map((p, i) => `select ${i} as cut_idx, count(*) as cnt from (${p.sql.replace(/;\s*$/, '')}) as t${i}`)
    .join('\nunion all\n');
}

/** バッチクエリの結果行を「ソース行番号 → 件数」のマップに変換する */
export function parseBatchCountResult(
  rows: Record<string, unknown>[],
  points: RowCountCutPoint[],
): Map<number, number> {
  const result = new Map<number, number>();
  for (const row of rows) {
    const idx = Number(row.cut_idx);
    const point = points[idx];
    if (point) result.set(point.line, Number(row.cnt));
  }
  return result;
}
