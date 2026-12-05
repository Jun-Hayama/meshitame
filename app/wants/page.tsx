'use client'

// チート（docs/v2-spec.md 16章 4）：いちばん上に「◯月のチート」のカード（v2.8.2 で今日の画面から移した）・カレンダー・予定の一覧
// 予定に入れた食事のチートは、meal_logs にも hearty を保存する（今日の画面の🔥チートと同じ形）
// カレンダーの日を押すと、その日の中身のシート（v2.8.4）。シートで直すのはチートだけ

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { BottomNav } from '@/components/BottomNav'
import { CheatItemPicker, type CheatPickerTarget } from '@/components/CheatItemPicker'
import { MonthMeshitameCard } from '@/components/MonthMeshitameCard'
import { CheatHintSheet } from '@/components/CheatHintSheet'
import { ExerciseSheet } from '@/components/ExerciseSheet'
import { DayDetailSheet } from '@/components/DayDetailSheet'
import {
  CHEAT_PLACE_LABELS,
  MEAL_CHOICE_EMOJI,
  MEAL_CHOICE_LABELS,
  WANT_KIND_LABELS,
  type MealSlot,
  type CheatHints,
  type ExerciseLogRow,
  type GoalPlanRow,
  type MealLogRow,
  type MonthCheat,
  type MonthlyWantRow,
  type WeightLog,
} from '@/types'
import { useReducePace } from '@/lib/reducePace'
import { savePlannedHearty } from '@/lib/plannedCheat'
import { scheduleFriendSync } from '@/lib/friends'
import {
  calcDailyIntakeFromPace,
  calcMealSlotTargets,
  calcMonthCheatStatus,
  calcMonthWeightChange,
  calcTodayShare,
  buildDayDetail,
  describeCheatCost,
  formatDateJST,
  getRecordableDateRange,
  getCheatLoadFrom,
  getCheatEmoji,
  getCheatName,
  getCheatPlace,
  getCheatRowEmoji,
  getMonthDateRange,
  listCheatsInRange,
} from '@/lib/calories'

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate()
}

export default function WantsPage() {
  const router = useRouter()
  const today = formatDateJST(new Date())
  const [year, setYear] = useState(() => Number(today.slice(0, 4)))
  const [month, setMonth] = useState(() => Number(today.slice(5, 7)))
  const [rows, setRows] = useState<MonthlyWantRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [goal, setGoal] = useState<GoalPlanRow | null>(null)
  const [addDate, setAddDate] = useState<string | null>(null) // null なら追加画面は閉じている
  // 表示している月の記録（v2.8.4。その日の中身と「この日の分」のため、持ち越しの分だけさかのぼって読む）
  const [mealLogs, setMealLogs] = useState<MealLogRow[]>([])
  const [monthExercises, setMonthExercises] = useState<ExerciseLogRow[]>([])
  const [monthWeights, setMonthWeights] = useState<WeightLog[]>([])
  const [dayOpen, setDayOpen] = useState<string | null>(null) // その日の中身のシート
  const [dayPicker, setDayPicker] = useState<{ target: CheatPickerTarget; editing: MonthlyWantRow | null } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  // 「◯月のチート」のカード（常に今月）：持ち越しのためにさかのぼって読む記録
  const todayYear = Number(today.slice(0, 4))
  const todayMonth = Number(today.slice(5, 7))
  const loadFrom = getCheatLoadFrom(todayYear, todayMonth)
  const monthStart = `${today.slice(0, 7)}-01`
  const [statusMeals, setStatusMeals] = useState<MealLogRow[]>([])
  const [exerciseLogs, setExerciseLogs] = useState<ExerciseLogRow[]>([])
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>([])
  const [hints, setHints] = useState<CheatHints | null>(null)
  const [walkSheet, setWalkSheet] = useState<number | null>(null) // ヒントの［記録する］：ウォーキングの分数

  useEffect(() => {
    async function load(userId: string) {
      setError(null)
      const [{ data, error: qErr }, { data: goalData }, { data: mealData }, { data: exerciseData }, { data: weightData }] =
        await Promise.all([
          supabase.from('monthly_wants').select('*').eq('user_id', userId).eq('is_active', true),
          supabase.from('goal_plans').select('*').eq('user_id', userId).eq('is_active', true).maybeSingle(),
          supabase.from('meal_logs').select('*').eq('user_id', userId).gte('log_date', loadFrom).lte('log_date', today),
          supabase.from('exercise_logs').select('*').eq('user_id', userId).gte('log_date', loadFrom).lte('log_date', today),
          supabase.from('weight_logs').select('*').eq('user_id', userId).gte('measured_at', monthStart).lte('measured_at', today),
        ])
      setGoal((goalData as GoalPlanRow) ?? null)
      setStatusMeals((mealData as MealLogRow[]) || [])
      setExerciseLogs((exerciseData as ExerciseLogRow[]) || [])
      setWeightLogs((weightData as WeightLog[]) || [])

      if (qErr) {
        setError(
          qErr.message.includes('relation') || qErr.code === '42P01'
            ? 'DBの migration_v2_monthly_wants.sql をまだ実行していないようです'
            : qErr.message
        )
        setRows([])
      } else {
        setRows((data as MonthlyWantRow[]) || [])
      }
      setLoading(false)
    }

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUserId(user.id)
      load(user.id)
    })
  }, [router, today, loadFrom, monthStart])

  // 食事のチートのコストに使う朝昼夜の目安。1日の目安 = 必要量 − 減らすペース（12-3）
  const { pace } = useReducePace(userId)
  const slotTargets = useMemo(
    () => (goal && pace ? calcMealSlotTargets(calcDailyIntakeFromPace(goal.tdee, goal.bmr, pace)) : []),
    [goal, pace]
  )

  // 表示している月の meal_logs・exercise_logs・weight_logs（v2.8.4）
  // meal_logs は予定の hearty（未来の日）も入るので月末まで。持ち越しのため getCheatLoadFrom の日から
  useEffect(() => {
    if (!userId) return
    const { from, to } = getMonthDateRange(year, month)
    const loadFromMonth = getCheatLoadFrom(year, month)
    let alive = true
    Promise.all([
      supabase.from('meal_logs').select('*').eq('user_id', userId).gte('log_date', loadFromMonth).lte('log_date', to),
      supabase.from('exercise_logs').select('*').eq('user_id', userId).gte('log_date', loadFromMonth).lte('log_date', to),
      supabase.from('weight_logs').select('*').eq('user_id', userId).gte('measured_at', from).lte('measured_at', to),
    ]).then(([{ data: mealData }, { data: exerciseData }, { data: weightData }]) => {
      if (!alive) return
      setMealLogs((mealData as MealLogRow[]) || [])
      setMonthExercises((exerciseData as ExerciseLogRow[]) || [])
      setMonthWeights((weightData as WeightLog[]) || [])
    })
    return () => { alive = false }
  }, [userId, year, month])

  const status = useMemo(
    () =>
      calcMonthCheatStatus({
        year: todayYear,
        month: todayMonth,
        today,
        wants: rows,
        mealLogs: statusMeals,
        exerciseLogs,
        slotTargets,
      }),
    [todayYear, todayMonth, today, rows, statusMeals, exerciseLogs, slotTargets]
  )
  const monthWeightDiffKg = useMemo(() => calcMonthWeightChange(weightLogs, today), [weightLogs, today])

  const prefix = `${year}-${String(month).padStart(2, '0')}`
  const monthCheats = useMemo(
    () => listCheatsInRange({ wants: rows, mealLogs, slotTargets, ...getMonthDateRange(year, month) }),
    [rows, mealLogs, slotTargets, year, month]
  )
  const planned = monthCheats.filter((c) => c.date > today)
  const recordRange = getRecordableDateRange(today)

  // その日の中身のシート（v2.8.4）
  const dayDetail = useMemo(
    () =>
      dayOpen
        ? buildDayDetail({ date: dayOpen, wants: rows, mealLogs, exerciseLogs: monthExercises, weightLogs: monthWeights, slotTargets })
        : null,
    [dayOpen, rows, mealLogs, monthExercises, monthWeights, slotTargets]
  )
  const dayShare = useMemo(
    () =>
      dayOpen && dayOpen <= today
        ? calcTodayShare({ date: dayOpen, wants: rows, mealLogs, exerciseLogs: monthExercises, slotTargets })
        : null,
    [dayOpen, today, rows, mealLogs, monthExercises, slotTargets]
  )
  // 頻度ベース（週◯回）の登録：コストには数えず、一覧に出すだけ（v2.8.2）
  const frequent = useMemo(() => rows.filter((r) => r.scheduled_date == null && r.times_per_week != null), [rows])

  function shiftMonth(delta: number) {
    const d = new Date(year, month - 1 + delta, 1)
    setYear(d.getFullYear())
    setMonth(d.getMonth() + 1)
  }

  // 削除：行を外す。食事のチートなら、その食事の hearty の記録も消す（ほかに同じ食事のチートがなければ）
  async function removeRow(row: MonthlyWantRow) {
    if (confirmDelete !== row.id) {
      setConfirmDelete(row.id)
      return
    }
    setConfirmDelete(null)
    const { error: upErr } = await supabase.from('monthly_wants').update({ is_active: false }).eq('id', row.id)
    if (upErr) {
      setError(upErr.message)
      return
    }
    const place = getCheatPlace(row)
    if (row.scheduled_date && place !== 'extra') {
      const others = rows.some(
        (r) => r.id !== row.id && r.scheduled_date === row.scheduled_date && getCheatPlace(r) === place
      )
      if (!others) await deleteHeartyLog(row.scheduled_date, place)
    }
    setRows((prev) => prev.filter((r) => r.id !== row.id))
    scheduleFriendSync(userId)
  }

  // その日・その食事の hearty の記録を消す（食事のチートを取り消したとき）
  async function deleteHeartyLog(date: string, slot: MealSlot) {
    if (!userId) return
    const { error: delErr } = await supabase
      .from('meal_logs')
      .delete()
      .eq('user_id', userId)
      .eq('log_date', date)
      .eq('slot', slot)
      .eq('choice', 'hearty')
    if (delErr) setError(delErr.message)
    const isRemoved = (l: MealLogRow) => l.log_date === date && l.slot === slot && l.choice === 'hearty'
    setMealLogs((prev) => prev.filter((l) => !isRemoved(l)))
    setStatusMeals((prev) => prev.filter((l) => !isRemoved(l)))
  }

  // meal_logs の1件を足す・置きかえる（同じ日・同じ食事は1件）
  function putMealLog(log: MealLogRow) {
    const replace = (prev: MealLogRow[]) => [...prev.filter((l) => !(l.log_date === log.log_date && l.slot === log.slot)), log]
    setMealLogs(replace)
    if (log.log_date <= today) setStatusMeals(replace)
  }

  // シートのチートの行を押したとき（v2.8.4）：品つきは直す形、品なしの🔥チートはその食事をチートにする形で開く
  function editDayCheat(cheat: MonthCheat) {
    if (cheat.place === 'extra') {
      setDayPicker({ target: { kind: 'extra', date: cheat.date }, editing: cheat.row })
      return
    }
    setDayPicker({ target: { kind: 'meal', date: cheat.date, slot: cheat.place }, editing: cheat.row })
  }

  // シートから直したチートを保存したら（食事のチートは meal_logs の hearty もあるようにする）
  async function handleDayCheatSaved(row: MonthlyWantRow | null) {
    const picker = dayPicker
    setDayPicker(null)
    if (!picker || !userId) return
    const editingId = picker.editing?.id
    setRows((prev) => {
      const rest = prev.filter((r) => r.id !== editingId && r.id !== row?.id)
      return row ? [...rest, row] : rest
    })
    scheduleFriendSync(userId)
    if (picker.target.kind !== 'meal') return
    try {
      const { data, error: upErr } = await supabase
        .from('meal_logs')
        .upsert(
          { user_id: userId, log_date: picker.target.date, slot: picker.target.slot, choice: 'hearty' },
          { onConflict: 'user_id,log_date,slot' }
        )
        .select()
        .maybeSingle()
      if (upErr) throw upErr
      if (data) putMealLog(data as MealLogRow)
    } catch (e) {
      setError((e as { message?: string }).message ?? '保存できませんでした')
    }
  }

  // シートから取り消したら：食事のチートなら、その食事にほかのチートがなければ hearty の記録も消す（記録なし = いつもの）
  async function handleDayCheatRemoved() {
    const picker = dayPicker
    setDayPicker(null)
    if (!picker) return
    const editingId = picker.editing?.id
    setRows((prev) => prev.filter((r) => r.id !== editingId))
    scheduleFriendSync(userId)
    if (picker.target.kind !== 'meal') return
    const { date, slot } = picker.target
    const others = rows.some((r) => r.id !== editingId && r.scheduled_date === date && getCheatPlace(r) === slot)
    if (!others) await deleteHeartyLog(date, slot)
  }

  async function handlePlanned(row: MonthlyWantRow | null) {
    setAddDate(null)
    if (!row || !userId) return
    setRows((prev) => [...prev, row])
    scheduleFriendSync(userId)
    try {
      const log = await savePlannedHearty(userId, row)
      if (log) putMealLog(log)
    } catch (e) {
      setError((e as { message?: string }).message ?? '保存できませんでした')
    }
  }

  const calendarDays = daysInMonth(year, month)
  const firstDow = new Date(year, month - 1, 1).getDay() // 0=日
  const emojisByDay = new Map<number, string>()
  for (const c of monthCheats) {
    const day = Number(c.date.slice(8, 10))
    emojisByDay.set(day, (emojisByDay.get(day) ?? '') + getCheatEmoji(c))
  }

  const cheatRow = (c: MonthCheat) => (
    <li key={c.key} className="flex items-center justify-between bg-stone-900 rounded-2xl px-4 py-3">
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-xl shrink-0">{getCheatEmoji(c)}</span>
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">
            <span className="text-stone-400 mr-1.5">
              {Number(c.date.slice(8, 10))}日 {CHEAT_PLACE_LABELS[c.place]}
            </span>
            {c.kind === 'hearty' ? MEAL_CHOICE_LABELS.hearty : getCheatName(c)}
          </p>
          <p className="text-stone-500 text-xs">{describeCheatCost(c.place, c.costKcal)}</p>
        </div>
      </div>
      {c.row ? (
        <button
          type="button"
          onClick={() => removeRow(c.row as MonthlyWantRow)}
          className={`text-xs px-2 shrink-0 ${confirmDelete === c.row.id ? 'text-rose-300 font-bold' : 'text-stone-600'}`}
        >
          {confirmDelete === c.row.id ? 'もう一度で削除' : '削除'}
        </button>
      ) : (
        <span className="text-stone-600 text-[11px] shrink-0 ml-2">今日の画面で直せます</span>
      )}
    </li>
  )

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 pb-28">
      <div className="max-w-md mx-auto px-5 pt-12">
        <header className="mb-6">
          <h1 className="text-xl font-bold">
            <span className="text-amber-400">{MEAL_CHOICE_EMOJI.hearty}</span> チート
          </h1>
          <p className="text-stone-500 text-sm mt-1">飲み会など、予定があるものはここに入れておきます</p>
        </header>

        {/* ◯月のチート（16章・16-追記 v2.6.2〜v2.8.1。v2.8.2 で今日の画面から移した） */}
        {!loading && (
          <section className="mb-6">
            <MonthMeshitameCard
              month={todayMonth}
              status={status}
              monthWeightDiffKg={monthWeightDiffKg}
              onOpenLog={() => router.push('/log')}
              onOpenHints={setHints}
            />
          </section>
        )}

        <div className="flex items-center justify-between mb-4">
          <button type="button" onClick={() => shiftMonth(-1)} aria-label="前の月" className="text-stone-500 px-2 py-1">‹</button>
          <p className="text-sm font-medium">{year}年{month}月</p>
          <button type="button" onClick={() => shiftMonth(1)} aria-label="次の月" className="text-stone-500 px-2 py-1">›</button>
        </div>

        {error && <p className="text-rose-400 text-sm mb-4">{error}</p>}

        {loading ? (
          <p className="text-amber-400 text-sm">読み込み中...</p>
        ) : (
          <>
            {/* 簡易カレンダー（v2.8.4：どの日も押すと、その日の中身のシート） */}
            <div className="grid grid-cols-7 gap-1 mb-2 text-center text-[10px] text-stone-600">
              {['日', '月', '火', '水', '木', '金', '土'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 mb-6">
              {Array.from({ length: firstDow }).map((_, i) => (
                <div key={`e-${i}`} />
              ))}
              {Array.from({ length: calendarDays }, (_, i) => {
                const day = i + 1
                const key = `${prefix}-${String(day).padStart(2, '0')}`
                const emojis = emojisByDay.get(day)
                const isToday = key === today
                const past = key < today
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setDayOpen(key)}
                    className={`aspect-square rounded-xl text-xs flex flex-col items-center justify-center border ${
                      isToday ? 'border-amber-400/60' : 'border-stone-800'
                    } ${emojis ? 'bg-amber-400/10' : 'bg-stone-900'} ${past ? 'opacity-60' : ''}`}
                  >
                    <span className={isToday ? 'text-amber-400' : 'text-stone-400'}>{day}</span>
                    {emojis && <span className="text-[10px] leading-none mt-0.5 truncate max-w-full">{emojis}</span>}
                  </button>
                )
              })}
            </div>

            <section className="mb-6">
              <h2 className="text-sm font-semibold text-stone-300 mb-3">予定</h2>
              {planned.length === 0 ? (
                <p className="text-stone-600 text-sm">まだ予定はありません</p>
              ) : (
                <ul className="space-y-2">{planned.map(cheatRow)}</ul>
              )}
            </section>

            {frequent.length > 0 && (
              <section className="mb-6">
                <h2 className="text-sm font-semibold text-stone-300 mb-1">よく食べるもの</h2>
                <p className="text-stone-600 text-xs mb-3">前に週◯回で登録したものです（数には入りません）</p>
                <ul className="space-y-2">
                  {frequent.map((w) => (
                    <li key={w.id} className="flex items-center justify-between bg-stone-900 rounded-2xl px-4 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-xl shrink-0">{getCheatRowEmoji(w)}</span>
                        <p className="text-sm font-medium truncate">{w.label || WANT_KIND_LABELS[w.kind]}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeRow(w)}
                        className={`text-xs px-2 shrink-0 ${confirmDelete === w.id ? 'text-rose-300 font-bold' : 'text-stone-600'}`}
                      >
                        {confirmDelete === w.id ? 'もう一度で削除' : '削除'}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <button
              type="button"
              onClick={() => setAddDate(today.startsWith(prefix) || prefix < today.slice(0, 7) ? today : `${prefix}-01`)}
              className="w-full bg-amber-400 text-stone-950 font-bold py-3.5 rounded-2xl text-sm"
            >
              予定に入れる
            </button>
          </>
        )}
      </div>

      {addDate && userId && (
        <CheatItemPicker
          userId={userId}
          goal={goal}
          today={today}
          target={{ kind: 'plan', date: addDate }}
          onClose={() => setAddDate(null)}
          onSaved={handlePlanned}
        />
      )}

      {dayDetail && (
        <DayDetailSheet
          detail={dayDetail}
          share={dayShare}
          isFuture={dayDetail.date > today}
          canEdit={dayDetail.date >= recordRange.min}
          canOpenDay={dayDetail.date >= recordRange.min && dayDetail.date <= recordRange.max}
          onEditCheat={editDayCheat}
          onOpenDay={() => router.push(`/?date=${dayDetail.date}`)}
          onAddPlan={() => {
            setDayOpen(null)
            setAddDate(dayDetail.date)
          }}
          onClose={() => setDayOpen(null)}
        />
      )}

      {dayPicker && userId && (
        <CheatItemPicker
          key={`${dayPicker.target.kind}:${dayPicker.target.date}:${dayPicker.editing?.id ?? ''}`}
          userId={userId}
          goal={goal}
          today={today}
          target={dayPicker.target}
          editing={dayPicker.editing}
          canRemove
          onClose={() => setDayPicker(null)}
          onSaved={handleDayCheatSaved}
          onRemoved={handleDayCheatRemoved}
        />
      )}

      {hints && (
        <CheatHintSheet
          hints={hints}
          onClose={() => setHints(null)}
          onRecordWalk={(minutes) => {
            // シートを閉じてから、うごための画面をウォーキング・その分数で開く（今日の記録として）
            setHints(null)
            setWalkSheet(minutes)
          }}
        />
      )}

      {walkSheet !== null && userId && (
        <ExerciseSheet
          userId={userId}
          logDate={today}
          initial={{ type: 'walking', minutes: walkSheet }}
          onClose={() => setWalkSheet(null)}
          onSaved={(row) => {
            setWalkSheet(null)
            setExerciseLogs((prev) => [...prev, row])
            setMonthExercises((prev) => [...prev, row])
            scheduleFriendSync(userId)
          }}
        />
      )}

      <BottomNav active="wants" />
    </div>
  )
}
