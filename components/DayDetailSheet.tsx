'use client'

// チートのタブのカレンダーの日のシート（docs/v2-spec.md 18-追記 v2.8.4）：その日に食べたもの・動いたもの
// 中身は lib/calories.ts の buildDayDetail・calcTodayShare で済ませて出すだけ。0件の項目は出さない（朝・昼・夜は記録がなければ「—」）
// シートの中で直すのはチートだけ（押すとチートを足す画面）。メシため・いつもの・うごためは「この日の記録を開く」から今日の画面で直す

import type { ReactNode } from 'react'
import {
  describeCheatCost,
  describeCheatItemsLine,
  describeExerciseLine,
  formatMonthDayWeekdayJa,
} from '@/lib/calories'
import {
  CHEAT_PLACE_LABELS,
  EXERCISE_LABEL,
  MEAL_CHOICE_EMOJI,
  MEAL_CHOICE_LABELS,
  type DayDetail,
  type MonthCheat,
  type TodayShare,
} from '@/types'

const num = (n: number) => n.toLocaleString('ja-JP')

export function DayDetailSheet({
  detail,
  share,
  isFuture,
  canEdit,
  canOpenDay,
  onEditCheat,
  onOpenDay,
  onAddPlan,
  onClose,
}: {
  detail: DayDetail
  share: TodayShare | null // 未来の日は null
  isFuture: boolean
  canEdit: boolean // 7日前〜未来の日だけ、チートを直せる
  canOpenDay: boolean // 7日前〜今日の日だけ「この日の記録を開く」
  onEditCheat: (cheat: MonthCheat) => void
  onOpenDay: () => void
  onAddPlan: () => void
  onClose: () => void
}) {
  const cheatButton = (cheat: MonthCheat, label?: string) => (
    <CheatLine key={cheat.key} cheat={cheat} label={label} onClick={canEdit ? () => onEditCheat(cheat) : undefined} />
  )
  const mealCheats = detail.meals.flatMap((m) => m.cheats)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div
        className="w-full max-w-md bg-stone-900 rounded-t-3xl px-5 pt-5 pb-10 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-start mb-4">
          <h3 className="font-bold">{formatMonthDayWeekdayJa(detail.date)}</h3>
          <button type="button" onClick={onClose} className="text-stone-500 text-sm shrink-0 ml-3">
            閉じる
          </button>
        </div>

        {isFuture ? (
          <>
            {mealCheats.length + detail.extras.length === 0 ? (
              <p className="text-stone-500 text-sm">まだ予定はありません</p>
            ) : (
              <ul className="space-y-1">
                {mealCheats.map((c) => cheatButton(c, CHEAT_PLACE_LABELS[c.place]))}
                {detail.extras.map((c) => cheatButton(c, CHEAT_PLACE_LABELS.extra))}
              </ul>
            )}
            <button
              type="button"
              onClick={onAddPlan}
              className="w-full mt-5 bg-amber-400 text-stone-950 font-bold py-3.5 rounded-2xl text-sm"
            >
              予定に入れる
            </button>
          </>
        ) : (
          <>
            <ul className="space-y-1 text-sm">
              {detail.weightKg !== null && (
                <Row label="体重">
                  <span className="text-stone-100 tabular-nums">{detail.weightKg.toFixed(1)}kg</span>
                </Row>
              )}
              {detail.meals.map((m) =>
                m.cheats.length > 0 ? (
                  m.cheats.map((c) => cheatButton(c, CHEAT_PLACE_LABELS[m.slot]))
                ) : (
                  <Row key={m.slot} label={CHEAT_PLACE_LABELS[m.slot]}>
                    <span className="text-stone-300">
                      {m.choice ? `${MEAL_CHOICE_EMOJI[m.choice]} ${MEAL_CHOICE_LABELS[m.choice]}` : '—'}
                    </span>
                  </Row>
                )
              )}
              {detail.extras.map((c) => cheatButton(c, CHEAT_PLACE_LABELS.extra))}
              {detail.exercises.map((log) => (
                <Row key={log.id} label={EXERCISE_LABEL}>
                  <span className="flex items-baseline justify-between gap-2 min-w-0">
                    <span className="text-stone-300 truncate">{describeExerciseLine(log)}</span>
                    <span className="text-stone-400 shrink-0 tabular-nums">{num(log.points)}kcal</span>
                  </span>
                </Row>
              ))}
            </ul>

            <p className="mt-4 pt-3 border-t border-stone-800 text-sm text-stone-400">
              貯めた分 <span className="text-emerald-400 tabular-nums">{num(detail.savedKcal)}kcal</span>
              {share && share.target > 0 && (
                <>
                  {' ／ '}この日の分 <span className="text-amber-400 tabular-nums">{num(share.target)}kcal</span>
                </>
              )}
            </p>

            {canOpenDay && (
              <button
                type="button"
                onClick={onOpenDay}
                className="w-full mt-5 bg-stone-800 text-stone-200 font-bold py-3.5 rounded-2xl text-sm"
              >
                この日の記録を開く
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li className="flex items-baseline gap-3 py-1.5">
      <span className="text-stone-500 text-xs w-20 shrink-0">{label}</span>
      <span className="flex-1 min-w-0">{children}</span>
    </li>
  )
}

// チートの行：「🍔 ダブルバーガー＋ポテトM　いつもの昼ごはんの範囲」。押すとチートを足す画面（直せる日だけ）
function CheatLine({ cheat, label, onClick }: { cheat: MonthCheat; label?: string; onClick?: () => void }) {
  const body = (
    <span className="flex items-baseline justify-between gap-2 min-w-0">
      <span className="text-stone-100 truncate">{describeCheatItemsLine(cheat)}</span>
      <span className="text-stone-400 shrink-0 text-xs">{describeCheatCost(cheat.place, cheat.costKcal)}</span>
    </span>
  )
  return (
    <li className="flex items-baseline gap-3 py-1.5 text-sm">
      <span className="text-stone-500 text-xs w-20 shrink-0">{label}</span>
      {onClick ? (
        <button type="button" onClick={onClick} className="flex-1 min-w-0 text-left">
          {body}
        </button>
      ) : (
        <span className="flex-1 min-w-0">{body}</span>
      )}
    </li>
  )
}
