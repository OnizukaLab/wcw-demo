import { StateEffect, StateField, RangeSetBuilder } from '@codemirror/state';
import type { Text } from '@codemirror/state';
import { Decoration, EditorView, WidgetType } from '@codemirror/view';
import type { DecorationSet } from '@codemirror/view';

/** 行番号 → 件数 のマップをディスパッチして表示を更新するエフェクト */
export const setRowCounts = StateEffect.define<Map<number, number> | null>();

class RowCountWidget extends WidgetType {
  private readonly count: number;

  constructor(count: number) {
    super();
    this.count = count;
  }

  eq(other: RowCountWidget): boolean {
    return other.count === this.count;
  }

  toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = 'row-count-badge';
    span.textContent = `→ ${this.count.toLocaleString()} rows`;
    span.title = 'この行までのデータフローにおける行数（サンプルデータ基準）';
    return span;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

function buildDecorations(doc: Text, counts: Map<number, number> | null): DecorationSet {
  if (!counts || counts.size === 0) return Decoration.none;
  const builder = new RangeSetBuilder<Decoration>();
  const sortedLines = [...counts.keys()].sort((a, b) => a - b);
  for (const lineNo of sortedLines) {
    if (lineNo < 1 || lineNo > doc.lines) continue;
    const line = doc.line(lineNo);
    builder.add(
      line.to,
      line.to,
      Decoration.widget({ widget: new RowCountWidget(counts.get(lineNo)!), side: 1 }),
    );
  }
  return builder.finish();
}

const rowCountField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const effect of tr.effects) {
      if (effect.is(setRowCounts)) {
        deco = buildDecorations(tr.state.doc, effect.value);
      }
    }
    return deco;
  },
  provide: f => EditorView.decorations.from(f),
});

const rowCountTheme = EditorView.baseTheme({
  '.row-count-badge': {
    marginLeft: '1.5em',
    padding: '0 6px',
    fontSize: '11px',
    borderRadius: '3px',
    fontFamily: 'var(--font-mono, monospace)',
    whiteSpace: 'pre',
    userSelect: 'none',
    opacity: '0.85',
  },
  '&light .row-count-badge': {
    color: '#57606a',
    background: 'rgba(0,0,0,0.05)',
  },
  '&dark .row-count-badge': {
    color: '#9aa4b2',
    background: 'rgba(255,255,255,0.08)',
  },
});

export function rowCountExtension() {
  return [rowCountField, rowCountTheme];
}
