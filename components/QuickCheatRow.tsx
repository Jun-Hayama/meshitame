'use client'

// 今日の記録の「すきまチート」（docs/v2-spec.md v2.8.2）。うごため（QuickExerciseRow）と同じ形・大きさ
// 3つ（pickQuickCheatItems）は押すとすぐ数量1で保存、［＋］はチートを足す画面。保存は呼び出し側（今日の画面）で行う
// その日に足したすきまチートは「今日は」の行にチップで出し、押すと直す・取り消す

import { CHEAT_GENRE_MAP, type CheatGenre } from '@/lib/cheatItems'
import { QUICK_CHEAT_EMOJI, QUICK_CHEAT_ITEM_EMOJI, QUICK_CHEAT_SECTION_NOTE } from '@/lib/calorieConstants'
import { CHEAT_PLACE_LABELS, type CheatItemSelection, type MonthlyWantRow } from '@/types'

function quickCheatEmoji(item: Pick<CheatItemSelection, 'genre' | 'name'>): string {
  return (
    QUICK_CHEAT_ITEM_EMOJI[`${item.genre}:${item.name}`] ?? CHEAT_GENRE_MAP[item.genre as CheatGenre]?.emoji ?? QUICK_CHEAT_EMOJI
  )
}

export function QuickCheatRow({
  isToday,
  rows,
  rowLabel,
  items,
  saving,
  onQuick,
  onEdit,
  onMore,
}: {
  isToday: boolean
  rows: MonthlyWantRow[] // その日のすきまチート（足した順）
  rowLabel: (row: MonthlyWantRow) => string // チップの文字（「🍺×2」「🍰ケーキ」）
  items: Omit<CheatItemSelection, 'qty'>[] // ワンタップの3つ
  saving: boolean
  onQuick: (item: Omit<CheatItemSelection, 'qty'>) => void
  onEdit: (row: MonthlyWantRow) => void
  onMore: () => void
}) {
  const button = 'min-w-0 rounded-xl py-2.5 font-bold disabled:opacity-50'

  return (
    <div>
      <div className="flex items-baseline gap-2 mb-2">
        <h3 className="text-xs font-medium text-stone-500">
          {QUICK_CHEAT_EMOJI} {CHEAT_PLACE_LABELS.extra}
        </h3>
        <p className="text-[11px] text-stone-600">{QUICK_CHEAT_SECTION_NOTE}</p>
      </div>
      <div className="bg-stone-900 rounded-2xl px-4 py-3">
        {rows.length > 0 && (
          <div className="flex items-center gap-1.5 mb-2 min-w-0">
            <p className="text-stone-400 text-xs shrink-0">{isToday ? '今日は' : 'この日は'}</p>
            <div className="flex gap-1.5 min-w-0 overflow-x-auto">
              {rows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => onEdit(row)}
                  className="shrink-0 bg-amber-400/10 text-amber-400 ring-1 ring-amber-400/40 rounded-full px-2.5 py-0.5 text-xs"
                >
                  {rowLabel(row)}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-4 gap-1.5">
          {items.map((item) => (
            <button
              key={`${item.genre}:${item.name}`}
              type="button"
              disabled={saving}
              onClick={() => onQuick(item)}
              aria-label={`${item.name}を足す`}
              className={`${button} bg-stone-800 text-amber-400 text-[11px] leading-tight px-1 flex flex-col items-center`}
            >
              <span className="text-sm leading-none mb-0.5">{quickCheatEmoji(item)}</span>
              <span className="w-full truncate">{item.name}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={onMore}
            aria-label={`ほかの${CHEAT_PLACE_LABELS.extra}`}
            className={`${button} border border-stone-600 text-stone-300 text-sm`}
          >
            ＋
          </button>
        </div>
      </div>
    </div>
  )
}
