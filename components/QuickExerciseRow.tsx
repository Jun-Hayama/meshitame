'use client'

// 今日の記録の「うごため」（16-追記 v2.6.3〜v2.6.5・18-追記 v2.8.1）。🚶🏃💪⚽ の4つは押すとすぐ保存、［＋］はうごための画面
// 4つの時間は設定画面の「うごための時間」（buildQuickExercises）、保存は呼び出し側（今日の画面）で行う
// ボタンは「アイコン＋時間」だけ。種類名と kcal は出さない（kcal はトーストで伝える）
// その日に記録したうごためは、すきまチート（QuickCheatRow）と同じチップで出し、押すと直す・取り消す（v2.8.4）

import { EXERCISE_SECTION_NOTE } from '@/lib/calorieConstants'
import { formatExerciseChip, sortExerciseLogs } from '@/lib/calories'
import {
  EXERCISE_EMOJI,
  EXERCISE_LABEL,
  EXERCISE_TYPE_EMOJI,
  EXERCISE_TYPE_LABELS,
  type ExerciseLogRow,
  type QuickExercise,
} from '@/types'

export function QuickExerciseRow({
  isToday,
  logs,
  onEdit,
  exercises,
  saving,
  onQuick,
  onMore,
}: {
  isToday: boolean
  logs: ExerciseLogRow[] // その日のうごため
  onEdit: (log: ExerciseLogRow) => void
  exercises: QuickExercise[] // 🚶🏃💪⚽ の4つ
  saving: boolean
  onQuick: (exercise: QuickExercise) => void
  onMore: () => void
}) {
  const button = 'min-w-0 whitespace-nowrap rounded-xl py-2.5 font-bold disabled:opacity-50'

  return (
    <div>
      <div className="flex items-baseline gap-2 mb-2">
        <h3 className="text-xs font-medium text-stone-500">
          {EXERCISE_EMOJI} {EXERCISE_LABEL}
        </h3>
        <p className="text-[11px] text-stone-600">{EXERCISE_SECTION_NOTE}</p>
      </div>
      {/* 朝・昼・夜の行と同じ枠（16-追記 v2.6.5）。すきまチート（QuickCheatRow）も同じ形 */}
      <div className="bg-stone-900 rounded-2xl px-4 py-3">
        {logs.length > 0 && (
          <div className="flex items-center gap-1.5 mb-2 min-w-0">
            <p className="text-stone-400 text-xs shrink-0">{isToday ? '今日は' : 'この日は'}</p>
            <div className="flex gap-1.5 min-w-0 overflow-x-auto">
              {sortExerciseLogs(logs).map((log) => (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => onEdit(log)}
                  aria-label={`${EXERCISE_TYPE_LABELS[log.exercise_type]}の記録を直す`}
                  className="shrink-0 bg-amber-400/10 text-amber-400 ring-1 ring-amber-400/40 rounded-full px-2.5 py-0.5 text-xs"
                >
                  {formatExerciseChip(log)}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-5 gap-1.5">
          {exercises.map((ex) => (
            <button
              key={ex.type}
              type="button"
              disabled={saving}
              onClick={() => onQuick(ex)}
              aria-label={`${EXERCISE_TYPE_LABELS[ex.type]} ${ex.minutes}分を記録`}
              // 「🚶120分」のように3桁のときは、入りきるように文字を少し小さくする
              className={`${button} bg-stone-800 text-amber-400 ${ex.minutes >= 100 ? 'text-[11px] tracking-tighter' : 'text-xs'}`}
            >
              {EXERCISE_TYPE_EMOJI[ex.type]}
              {ex.minutes}分
            </button>
          ))}
          <button
            type="button"
            onClick={onMore}
            aria-label={`ほかの${EXERCISE_LABEL}`}
            className={`${button} border border-stone-600 text-stone-300 text-sm`}
          >
            ＋
          </button>
        </div>
      </div>
    </div>
  )
}
