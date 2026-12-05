import { describe, it, expect } from 'vitest'
import {
  calcBaseMetabolism,
  calcTDEE,
  calcBMI,
  calcStandardWeight,
  getAnnualLossLimitRate,
  checkLossLimit,
  calcGates,
  calcMonthlyTarget,
  calcDailySaving,
  calcDailyIntakeTarget,
  estimateMonthsToTarget,
  calcCurrentMonthTargets,
  formatDateJST,
  calcRecoveryOptions,
  getDaysInMonth,
  calcMealSlotTargets,
  pickMealExamples,
  sumCheatItemsKcal,
  calcCheatCost,
  getCheatKind,
  buildCheatLabel,
  getMonthlyWantRowCost,
  sortCheatItemsByUsage,
  getReplacedMealKeys,
  calcMonthEarnedPt,
  calcMonthEarnedBreakdown,
  calcDailyIntakeFromPace,
  calcPaceKgPerMonth,
  expandHeartyCheats,
  calcEarnedBreakdown,
  getWeekRange,
  getReviewWeek,
  calcWeekSummary,
  describeWeekEarned,
  calcExercisePoints,
  addDaysToDateStr,
  getRecordableDateRange,
  isRecordableDate,
  formatMonthDayWeekday,
  parseWeightInput,
  calcWeightAverage,
  calcWeekOverWeek,
  formatWeightChange,
  calcPlanMonthTargets,
  decideMonthTargets,
  getMonthStartAverageDate,
  getMonthTargetMode,
  monthTargetsToRow,
  monthTargetsFromRow,
  calcExtendedPeriodMonths,
  daysBetween,
  getPlanMonthEndDate,
  buildTargetLine,
  getTargetWeightOn,
  calcTargetGap,
  detectNewMilestones,
  calcMealExampleKcal,
  buildMealExampleBreakdown,
  roundUpKcal,
  shouldShowWeightReassurance,
  isWeightRisingThreeWeeks,
  calcMonthWeightChange,
  describeMonthWeightChange,
  calcBeerEquivalent,
  calcExerciseMinutes,
  formatExerciseLog,
  buildLogDays,
  buildCheatEvents,
  calcWeightYRange,
  calcWeightChangeInRange,
  describeWeightChangeShort,
  buildCheatWeightChart,
  getCheatPlace,
  listCheatsInRange,
  calcCarryover,
  calcMonthCheatStatus,
  detectNewlyCleared,
  getCheatName,
  getCheatItemEmojis,
  hasMonthCheats,
  calcCheatCardBar,
  pickCheatEquivalent,
  describeCheatHeadline,
  pickEasiestWay,
  describeEasiestWay,
  buildCheatHints,
  formatDurationMinutes,
  formatSteps,
  describeDayExercises,
  describeShortLabel,
  getCheatLoadFrom,
  isCheatCovered,
  describePlannedLine,
  describeEasyWalkLine,
  normalizeExercisePresets,
  buildQuickExercises,
  listExercisePresetOptions,
  calcTodayShare,
  getTodayShareState,
  splitPlannedShare,
  describeTodayShareToast,
  describePlannedShareLine,
  pickQuickCheatItems,
  isWaterHeavyRow,
  listWaterHeavyDays,
  calcWaterRetention,
  formatDayInText,
  describeWaterTodayLine,
  describeWaterReturnToast,
  describeWaterReturnLine,
  getWaterCheatName,
  calcApproachPct,
  calcApproachOn,
  calcCourseStatus,
  listCheatLooks,
  buildFootprints,
  countCheatEmojis,
  hideCheatContents,
  buildFriendProgress,
  calcPromiseReadiness,
  isPromiseAllReady,
  isPromiseMonthAhead,
  describePromiseNotStarted,
  isValidPromiseDate,
  getPromiseDateRange,
  splitPromises,
  describePromiseLine,
  describeCourseLine,
  describeWaterBadge,
  describeCheatCost,
  parseViewDateParam,
  formatMonthDayWeekdayJa,
  buildDayDetail,
  formatExerciseChip,
  describeExerciseLine,
} from '@/lib/calories'
import type { ExerciseLogRow, MealLogRow, MonthlyWantRow, WantEntry } from '@/types'
import { CHEAT_ITEMS } from '@/lib/cheatItems'
import { FOOD_ITEM_MAP } from '@/lib/foodItems'
import { MEAL_EXAMPLES } from '@/lib/mealExamples'

// 2026-11 は30日。2026-11-01 は日曜、2026-11-02 は月曜
const nov = (d: number) => new Date(2026, 10, d)

describe('仕様の例：178cm・104kg・1年で15kg', () => {
  const limit = checkLossLimit({
    heightCm: 178,
    currentWeightKg: 104,
    targetWeightKg: 89,
    periodMonths: 12,
  })

  it('BMI約32.8で、年15kg（約14%）は上限内', () => {
    expect(limit.bmi).toBeCloseTo(32.8, 1)
    expect(limit.annualLimitRate).toBe(0.15)
    expect(limit.limitKg).toBeCloseTo(15.6)
    expect(limit.targetLossKg / 104).toBeCloseTo(0.144, 3)
    expect(limit.withinLimit).toBe(true)
    expect(limit.suggestedPeriodMonths).toBeNull()
  })

  it('ゲートは −5.25 / −4.5 / −3.0 / −2.25kg', () => {
    const plan = calcGates(104, 15, 12)
    expect(plan.gates.map((g) => g.lossKg)).toEqual([
      expect.closeTo(5.25),
      expect.closeTo(4.5),
      expect.closeTo(3.0),
      expect.closeTo(2.25),
    ])
    expect(plan.gates.map((g) => g.endMonth)).toEqual([3, 6, 9, 12])
    expect(plan.gates[3].targetWeightKg).toBeCloseTo(89)
    // ゲート1の最低ライン 104 × 3% = 3.12kg を満たす
    expect(plan.gate1MinKg).toBeCloseTo(3.12)
    expect(plan.gate1MeetsMinimum).toBe(true)
  })

  it('ゲート1は月1.75kg、30日の月で1日の貯金420kcal', () => {
    const plan = calcGates(104, 15, 12)
    const monthlyKg = calcMonthlyTarget(plan.gates[0].lossKg)
    expect(monthlyKg).toBeCloseTo(1.75)

    // 40歳男性・活動ふつう：BMR 2109 / TDEE 3269 → 上限 min(750, 1010) = 750
    const bmr = calcBaseMetabolism(104, 178, 40, 'male')
    const tdee = calcTDEE(bmr, 'moderate')
    const saving = calcDailySaving(monthlyKg, 2026, 11, tdee, bmr)
    expect(getDaysInMonth(2026, 11)).toBe(30)
    expect(saving.savingKcal).toBe(420)
    expect(saving.capped).toBe(false)
    expect(calcDailyIntakeTarget(tdee, saving.savingKcal, bmr)).toBe(tdee - 420)
  })
})

describe('BMIと上限チェック', () => {
  it('標準体重はBMI22', () => {
    expect(calcStandardWeight(178)).toBeCloseTo(69.7, 1)
    expect(calcBMI(178, calcStandardWeight(178))).toBeCloseTo(22)
  })

  it('BMIの境界：25未満 / 25以上35未満 / 35以上', () => {
    expect(getAnnualLossLimitRate(24.99)).toBe(0.05)
    expect(getAnnualLossLimitRate(25)).toBe(0.15)
    expect(getAnnualLossLimitRate(34.99)).toBe(0.15)
    expect(getAnnualLossLimitRate(35)).toBe(0.2)
  })

  it('期間で上限を按分し、超える場合は3ヶ月単位で延長を提案', () => {
    // 104kg・BMI15% → 年15.6kg。6ヶ月なら7.8kgが上限
    const r = checkLossLimit({ heightCm: 178, currentWeightKg: 104, targetWeightKg: 89, periodMonths: 6 })
    expect(r.limitKg).toBeCloseTo(7.8)
    expect(r.withinLimit).toBe(false)
    expect(r.suggestedPeriodMonths).toBe(12)

    // 20kg なら 20 / 15.6 × 12 = 15.4ヶ月 → 18ヶ月
    const r2 = checkLossLimit({ heightCm: 178, currentWeightKg: 104, targetWeightKg: 84, periodMonths: 12 })
    expect(r2.suggestedPeriodMonths).toBe(18)
  })

  it('期間が3ヶ月単位でなければエラー', () => {
    expect(() =>
      checkLossLimit({ heightCm: 178, currentWeightKg: 104, targetWeightKg: 89, periodMonths: 4 })
    ).toThrow()
  })
})

describe('ゲート配分', () => {
  it('12ヶ月以外は均等配分', () => {
    const plan = calcGates(104, 6, 6)
    expect(plan.gates).toHaveLength(2)
    expect(plan.gates.map((g) => g.lossKg)).toEqual([expect.closeTo(3), expect.closeTo(3)])
  })

  it('ゲート1が現体重の3%に届かなければフラグを立てる', () => {
    // 104kg で年5kg → ゲート1 1.75kg < 3.12kg
    expect(calcGates(104, 5, 12).gate1MeetsMinimum).toBe(false)
  })
})

describe('1日の貯金の上限', () => {
  it('750kcalで頭打ち', () => {
    // 月4kg × 7200 ÷ 30 = 960
    const r = calcDailySaving(4, 2026, 11, 3500, 2000)
    expect(r).toEqual({ savingKcal: 750, uncappedKcal: 960, capKcal: 750, capped: true })
  })

  it('TDEE − 基礎代謝 で頭打ち（目安が基礎代謝を下回らない。12-3で −150 は廃止）', () => {
    // 活動少なめ：BMR 2109 / TDEE 2531 → 上限 422。月2kg = 480kcal/日 で上限に当たる
    const bmr = calcBaseMetabolism(104, 178, 40, 'male')
    const tdee = calcTDEE(bmr, 'low')
    const r = calcDailySaving(2, 2026, 11, tdee, bmr)
    expect(r.capKcal).toBe(tdee - bmr)
    expect(r.savingKcal).toBe(r.capKcal)
    expect(r.capped).toBe(true)
    expect(calcDailyIntakeTarget(tdee, r.savingKcal, bmr)).toBe(bmr)
  })

  it('TDEE = 基礎代謝なら貯金0', () => {
    expect(calcDailySaving(1, 2026, 11, 2000, 2000).savingKcal).toBe(0)
  })

  it('31日の月は日割りが小さくなる', () => {
    expect(calcDailySaving(1.75, 2026, 12, 3500, 2000).savingKcal).toBe(406)
  })
})

describe('マイナス時の解消方法', () => {
  const wants: WantEntry[] = [{ id: 'ramen', kind: 'ramen', date: '2026-11-06' }]

  it('運動・軽め・欲望を通常の食事に、を数字つきで返す', () => {
    expect(calcRecoveryOptions(300, wants)).toEqual([
      { type: 'exercise', exercise: 'walking_30min', count: 2, points: 300 },
      { type: 'light_meals', count: 2, points: 300 },
      { type: 'swap_want', wantId: 'ramen', kind: 'ramen', points: 500 },
    ])
  })

  it('端数は切り上げ（600pt → 軽め4食）', () => {
    const options = calcRecoveryOptions(560, [])
    expect(options).toContainEqual({ type: 'light_meals', count: 4, points: 600 })
  })

  it('マイナスでなければ選択肢なし', () => {
    expect(calcRecoveryOptions(0, wants)).toEqual([])
  })
})

describe('目標までの期間の目安', () => {
  it('上限750kcal/日で15kg → 約4.75ヶ月 → 3ヶ月単位で6ヶ月', () => {
    // 750 × 30.4 ÷ 7200 = 3.1666kg/月 → 15 ÷ 3.1666 = 4.74ヶ月
    expect(estimateMonthsToTarget(15, 750)).toBe(6)
  })

  it('ちょうど割り切れるときは切り上げない', () => {
    // 1ヶ月 = 600 × 30.4 ÷ 7200 = 2.5333kg → 3ヶ月で 7.6kg
    expect(estimateMonthsToTarget(7.6, 600)).toBe(3)
  })

  it('少しでも超えたら次の3ヶ月へ', () => {
    expect(estimateMonthsToTarget(7.7, 600)).toBe(6)
  })

  it('貯金が0以下なら届かないので null', () => {
    expect(estimateMonthsToTarget(5, 0)).toBeNull()
    expect(estimateMonthsToTarget(5, -100)).toBeNull()
  })

  it('目標が0kg以下なら0ヶ月', () => {
    expect(estimateMonthsToTarget(0, 500)).toBe(0)
  })
})

describe('基礎代謝：性別その他', () => {
  it('男性式と女性式の平均を四捨五入', () => {
    // 男性 2108.792、女性 1787.525 → 平均 1948.1585
    expect(calcBaseMetabolism(104, 178, 40, 'male')).toBe(2109)
    expect(calcBaseMetabolism(104, 178, 40, 'female')).toBe(1788)
    expect(calcBaseMetabolism(104, 178, 40, 'other')).toBe(1948)
  })
})

describe('今月の1日の貯金・目安', () => {
  // 104kg・12ヶ月で15kg → ゲート 5.25 / 4.5 / 3.0 / 2.25kg
  const plan = {
    start_date: '2026-11-08',
    period_months: 12,
    gates: calcGates(104, 15, 12).gates,
    tdee: 3000,
    bmr: 2000,
  }

  it('開始月：ゲート1 ÷ 3 = 1.75kg、11月は30日', () => {
    const t = calcCurrentMonthTargets(plan, nov(20))
    expect(t.monthNumber).toBe(1)
    expect(t.gateIndex).toBe(1)
    expect(t.finished).toBe(false)
    expect(t.monthlyTargetKg).toBeCloseTo(1.75)
    expect(t.dailySaving.savingKcal).toBe(420) // 1.75 × 7200 ÷ 30
    expect(t.dailyIntakeKcal).toBe(2580)
  })

  it('2ヶ月目：ゲート1のまま、12月は31日', () => {
    const t = calcCurrentMonthTargets(plan, new Date(2026, 11, 15))
    expect(t.monthNumber).toBe(2)
    expect(t.gateIndex).toBe(1)
    expect(t.dailySaving.savingKcal).toBe(406) // 1.75 × 7200 ÷ 31 = 406.45
  })

  it('4ヶ月目：ゲート2（4.5kg ÷ 3）、2027年2月は28日', () => {
    const t = calcCurrentMonthTargets(plan, new Date(2027, 1, 10))
    expect(t.monthNumber).toBe(4)
    expect(t.gateIndex).toBe(2)
    expect(t.monthlyTargetKg).toBeCloseTo(1.5)
    expect(t.dailySaving.savingKcal).toBe(386) // 1.5 × 7200 ÷ 28 = 385.7
  })

  it('最終月（12ヶ月目）はゲート4', () => {
    const t = calcCurrentMonthTargets(plan, new Date(2027, 9, 31))
    expect(t.monthNumber).toBe(12)
    expect(t.gateIndex).toBe(4)
    expect(t.finished).toBe(false)
  })

  it('期間外：終了フラグ、貯金0でTDEEどおり', () => {
    const t = calcCurrentMonthTargets(plan, new Date(2027, 10, 1))
    expect(t.monthNumber).toBe(13)
    expect(t.finished).toBe(true)
    expect(t.gateIndex).toBeNull()
    expect(t.dailySaving.savingKcal).toBe(0)
    expect(t.dailyIntakeKcal).toBe(3000)
  })

  it('開始前の日付は1ヶ月目として扱う', () => {
    const t = calcCurrentMonthTargets(plan, new Date(2026, 9, 31))
    expect(t.monthNumber).toBe(1)
    expect(t.gateIndex).toBe(1)
  })

  it('月は日本時間で数える（UTC 11/30 16:00 = 日本時間 12/1）', () => {
    const t = calcCurrentMonthTargets(plan, new Date('2026-11-30T16:00:00Z'))
    expect(t.month).toBe(12)
    expect(t.monthNumber).toBe(2)
  })
})

describe('日本時間の日付', () => {
  it('UTC 15:00 以降は日本時間で翌日', () => {
    expect(formatDateJST(new Date('2026-11-07T14:59:00Z'))).toBe('2026-11-07')
    expect(formatDateJST(new Date('2026-11-07T15:00:00Z'))).toBe('2026-11-08')
  })
})

describe('朝・昼・夜の目安', () => {
  it('朝昼夜の合計は1日の目安そのまま（12-3で −150 は廃止）', () => {
    const slots = calcMealSlotTargets(2000)
    expect(slots.map((s) => s.slot)).toEqual(['morning', 'lunch', 'dinner'])
    expect(slots.reduce((sum, s) => sum + s.kcal, 0)).toBe(2000)
  })
})

describe('毎日の目安 = 必要量 − 減らすペース（12-3）', () => {
  it('必要量2150・ふつう → 目安1910。基礎代謝1950なら目安1950', () => {
    expect(calcDailyIntakeFromPace(2150, 1500, 'normal')).toBe(1910)
    expect(calcDailyIntakeFromPace(2150, 1950, 'normal')).toBe(1950)
  })

  it('キープ 0 / ゆっくり −120 / ふつう −240 / しっかり −480（月0/0.5/1/2kg）', () => {
    expect(['keep', 'slow', 'normal', 'hard'].map((p) => calcDailyIntakeFromPace(2150, 1500, p as 'keep'))).toEqual([
      2150, 2030, 1910, 1670,
    ])
    expect(['slow', 'normal', 'hard'].map((p) => calcPaceKgPerMonth(p as 'slow'))).toEqual([0.5, 1, 2])
  })
})

describe('目安くらいの例・がっつりの例（10-2）', () => {
  it('目安くらいは目安の±15%、がっつりは目安+300以上だけ。どちらも近い順', () => {
    for (const t of calcMealSlotTargets(2300)) {
      const { normal, hearty } = pickMealExamples(t.slot, t.kcal)
      for (const m of normal) expect(Math.abs(m.kcal - t.kcal)).toBeLessThanOrEqual(t.kcal * 0.15)
      for (const m of hearty) expect(m.kcal).toBeGreaterThanOrEqual(t.kcal + 300)
      const dist = normal.map((m) => Math.abs(m.kcal - t.kcal))
      expect(dist).toEqual([...dist].sort((a, b) => a - b))
      const hk = hearty.map((m) => m.kcal)
      expect(hk).toEqual([...hk].sort((a, b) => a - b))
    }
  })

  it('がっつりは目安+300を50kcal単位で切り上げた値以上だけ（境界）', () => {
    // 目安 750 → 750 + 300 = 1050。kcal は辞書から：ご飯250、ご飯（大盛り）400
    const menu = [
      { name: 'a', genre: 'gaishoku' as const, slots: ['dinner' as const], items: [{ id: 'rice' as const, qty: 4 }] },
      { name: 'b', genre: 'gaishoku' as const, slots: ['dinner' as const], items: [{ id: 'rice_large' as const, qty: 2 }, { id: 'rice' as const, qty: 1 }] },
    ]
    // a = 1000、b = 1050
    const r = pickMealExamples('dinner', 750, menu)
    expect(r.heartyMinKcal).toBe(1050)
    expect(r.hearty.map((m) => m.name)).toEqual(['b'])
    // 目安 749 → 1049 → 表示も絞り込みも 1050
    expect(pickMealExamples('dinner', 749, menu).heartyMinKcal).toBe(1050)
    expect(pickMealExamples('dinner', 749, menu).hearty.map((m) => m.name)).toEqual(['b'])
  })

  it('その食事のメニューだけを出す', () => {
    const { normal, hearty } = pickMealExamples('morning', 450)
    for (const m of [...normal, ...hearty]) expect(m.slots).toContain('morning')
  })

  it('例の kcal は辞書から計算する（表示の kcal = 内訳の合計）', () => {
    const { normal } = pickMealExamples('lunch', 700)
    for (const m of normal) {
      expect(m.kcal).toBe(calcMealExampleKcal(m.items))
      expect(buildMealExampleBreakdown(m.items).reduce((sum, r) => sum + r.kcal, 0)).toBe(m.kcal)
    }
  })

  it('ジャンルが混ざる（同じジャンルばかりにならない）', () => {
    const { normal } = pickMealExamples('lunch', 700)
    expect(new Set(normal.map((m) => m.genre)).size).toBeGreaterThanOrEqual(3)
  })

  it('1日の目安1300〜3300kcalのどこでも、両方3〜8個出る', () => {
    for (let d = 1300; d <= 3300; d += 25) {
      for (const t of calcMealSlotTargets(d)) {
        const { normal, hearty } = pickMealExamples(t.slot, t.kcal)
        expect(normal.length, `${d} ${t.slot} 目安くらい`).toBeGreaterThanOrEqual(3)
        expect(hearty.length, `${d} ${t.slot} がっつり`).toBeGreaterThanOrEqual(3)
        expect(normal.length).toBeLessThanOrEqual(8)
        expect(hearty.length).toBeLessThanOrEqual(8)
      }
    }
  })
})

describe('チートを細かく登録する（10-3）', () => {
  const item = (genre: string, name: string) => {
    const found = CHEAT_ITEMS.find((i) => i.genre === genre && i.name === name)
    if (!found) throw new Error(`no item ${genre}/${name}`)
    return found
  }
  const iekei = { ...item('ramen', '家系'), qty: 1 }
  const rice = { ...item('ramen', 'ライス'), qty: 1 }
  const beer = { ...item('alcohol', 'ビール500ml'), qty: 2 }
  const karaage = { ...item('snack_food', '唐揚げ'), qty: 1 }

  it('家系ラーメン＋ライスを、目安1083kcalの夜の代わりにする → コスト 117pt', () => {
    const total = sumCheatItemsKcal([iekei, rice])
    expect(total).toBe(1200)
    expect(calcCheatCost('replace', total, 1083)).toBe(117)
  })

  it('ビール500ml×2＋唐揚げを上乗せ → コスト 750pt', () => {
    const total = sumCheatItemsKcal([beer, karaage])
    expect(calcCheatCost('addon', total, 1083)).toBe(750)
  })

  it('置き換えで目安より少ないときはコスト0', () => {
    expect(calcCheatCost('replace', 300, 1083)).toBe(0)
  })

  it('kind は最初に選んだアイテムのジャンルから', () => {
    expect(getCheatKind([iekei])).toBe('ramen')
    expect(getCheatKind([beer])).toBe('evening_drink')
    expect(getCheatKind([{ genre: 'cake' }])).toBe('other')
  })

  it('名前は数量つきでつなぐ', () => {
    expect(buildCheatLabel([beer, karaage])).toBe('ビール500ml×2＋唐揚げ')
  })

  it('登録済みの行：中身なしは WANT_COSTS、中身ありは置き換えの食事の目安で計算', () => {
    const slots = [
      { slot: 'morning' as const, kcal: 500 },
      { slot: 'lunch' as const, kcal: 700 },
      { slot: 'dinner' as const, kcal: 1083 },
    ]
    expect(
      getMonthlyWantRowCost({ kind: 'ramen', cheat_type: null, replace_slot: null, total_kcal: null }, slots)
    ).toBe(500)
    expect(
      getMonthlyWantRowCost({ kind: 'ramen', cheat_type: 'replace', replace_slot: 'dinner', total_kcal: 1200 }, slots)
    ).toBe(117)
    expect(
      getMonthlyWantRowCost({ kind: 'ramen', cheat_type: 'replace', replace_slot: 'lunch', total_kcal: 1200 }, slots)
    ).toBe(500)
    expect(
      getMonthlyWantRowCost({ kind: 'evening_drink', cheat_type: 'addon', replace_slot: null, total_kcal: 750 }, slots)
    ).toBe(750)
  })

  it('使った回数が多いアイテムを上に出す', () => {
    const items = [item('alcohol', 'ビール350ml'), item('alcohol', 'ビール500ml'), item('alcohol', 'ハイボール1杯')]
    const sorted = sortCheatItemsByUsage(items, [
      { items: [{ genre: 'alcohol', name: 'ハイボール1杯', qty: 3 }] },
      { items: [{ genre: 'alcohol', name: 'ハイボール1杯', qty: 1 }, { genre: 'alcohol', name: 'ビール500ml', qty: 1 }] },
      { items: null },
    ])
    expect(sorted.map((i) => i.name)).toEqual(['ハイボール1杯', 'ビール500ml', 'ビール350ml'])
  })
})

describe('週の振り返り（12-5）', () => {
  // 2026-11-09 は月曜、2026-11-15 は日曜。2026-11-30 は月曜（週は 11/30〜12/6）
  it('週は月曜〜日曜で区切る', () => {
    expect(getWeekRange('2026-11-09')).toEqual({ from: '2026-11-09', to: '2026-11-15' })
    expect(getWeekRange('2026-11-12')).toEqual({ from: '2026-11-09', to: '2026-11-15' })
    expect(getWeekRange('2026-11-15')).toEqual({ from: '2026-11-09', to: '2026-11-15' })
    expect(getWeekRange('2026-11-16')).toEqual({ from: '2026-11-16', to: '2026-11-22' })
  })

  it('月をまたぐ週（11/30〜12/6）・年をまたぐ週（12/28〜1/3）', () => {
    expect(getWeekRange('2026-12-03')).toEqual({ from: '2026-11-30', to: '2026-12-06' })
    expect(getWeekRange('2027-01-01')).toEqual({ from: '2026-12-28', to: '2027-01-03' })
  })

  it('振り返りカードは日曜（その週）と次の月曜（前の週）だけ', () => {
    expect(getReviewWeek('2026-11-15')).toEqual({ from: '2026-11-09', to: '2026-11-15' })
    expect(getReviewWeek('2026-11-16')).toEqual({ from: '2026-11-09', to: '2026-11-15' })
    expect(getReviewWeek('2026-11-14')).toBeNull()
    expect(getReviewWeek('2026-11-17')).toBeNull()
  })

  it('月をまたぐ週も日付で集計する（月のゲージとは別）', () => {
    const mealLogs = [
      { log_date: '2026-11-29', slot: 'lunch' as const, choice: 'light' as const }, // 前の週
      { log_date: '2026-11-30', slot: 'lunch' as const, choice: 'light' as const },
      { log_date: '2026-12-01', slot: 'dinner' as const, choice: 'light' as const },
      { log_date: '2026-12-02', slot: 'dinner' as const, choice: 'hearty' as const },
      { log_date: '2026-12-07', slot: 'dinner' as const, choice: 'light' as const }, // 次の週
    ]
    const exerciseLogs = [
      { log_date: '2026-11-30', points: 150 },
      { log_date: '2026-12-06', points: 150 },
    ]
    const banshaku: MonthlyWantRow = {
      id: 'b1', user_id: 'u', kind: 'evening_drink', scheduled_date: '2026-12-05', times_per_week: null,
      label: null, is_active: true, created_at: '2026-11-01T00:00:00Z',
      cheat_type: 'addon', replace_slot: null, items: null, total_kcal: 500,
    }
    const week = calcWeekSummary({
      from: '2026-11-30', mealLogs, exerciseLogs, wants: [banshaku], slotTargets: [], weightLogs: [],
    })
    expect(week.to).toBe('2026-12-06')
    expect(week.earned).toEqual({ tamemeshiCount: 2, tamemeshiPt: 300, exerciseCount: 2, exercisePt: 300, totalPt: 600 })
    expect(week.cheats.map((e) => (e.kind === 'hearty' ? `🔥${e.date}` : `★${e.date}`))).toEqual(['🔥2026-12-02', '★2026-12-05'])
    expect(week.cheatKcal).toBe(800)
    expect(week.weightDiffKg).toBeNull()

    // 同じ記録でも月のゲージは月で区切る
    expect(calcEarnedBreakdown({ from: '2026-11-01', to: '2026-11-30', mealLogs, exerciseLogs }).totalPt).toBe(450)
  })

  it('体重の記録があれば前週との差（日曜の7日平均 − 前の日曜の7日平均）', () => {
    const weightLogs = [
      { measured_at: '2026-11-03', weight_kg: 100.4 },
      { measured_at: '2026-11-05', weight_kg: 100.2 },
      { measured_at: '2026-11-07', weight_kg: 100.0 },
      { measured_at: '2026-11-10', weight_kg: 99.9 },
      { measured_at: '2026-11-12', weight_kg: 99.7 },
      { measured_at: '2026-11-14', weight_kg: 99.5 },
    ]
    const week = calcWeekSummary({ from: '2026-11-09', mealLogs: [], exerciseLogs: [], wants: [], slotTargets: [], weightLogs })
    expect(week.weightDiffKg).toBeCloseTo(99.7 - 100.2)
  })

  it('言葉はポジティブに・kcal で・符号なし：1950kcal → 飲み会1回ぶん', () => {
    expect(describeWeekEarned(1950)).toBe('今週は 1,950kcal 貯まりました。飲み会1回ぶんです🍻')
    expect(describeWeekEarned(600)).toBe('今週は 600kcal 貯まりました。ワイン1本ぶんです🍷')
    expect(describeWeekEarned(150)).toBe('今週は 150kcal 貯まりました。ビール1本ぶんです🍺')
    expect(describeWeekEarned(100)).toBe('今週は 100kcal 貯まりました')
    expect(describeWeekEarned(0)).not.toMatch(/[−+-]\d|pt/)
  })
})

describe('運動の記録（10-5）', () => {
  it('種類×時間：既存の値と一致（ウォーキング30分=150pt、ランニング30分=300pt、筋トレ60分=300pt）', () => {
    expect(calcExercisePoints({ type: 'walking', minutes: 30 })).toBe(150)
    expect(calcExercisePoints({ type: 'running', minutes: 30 })).toBe(300)
    expect(calcExercisePoints({ type: 'weights', minutes: 60 })).toBe(300)
    expect(calcExercisePoints({ type: 'cycling', minutes: 20 })).toBe(140)
    expect(calcExercisePoints({ type: 'sports', minutes: 60 })).toBe(420)
  })

  it('歩数：1000歩 = 35pt（端数は切り捨て）', () => {
    expect(calcExercisePoints({ type: 'steps', steps: 1000 })).toBe(35)
    expect(calcExercisePoints({ type: 'steps', steps: 8000 })).toBe(280)
    expect(calcExercisePoints({ type: 'steps', steps: 1500 })).toBe(52)
  })

  it('記録したptはその月のメシポに加算される', () => {
    const base = { year: 2026, month: 11, today: '2026-11-10', mealLogs: [] }
    const without = calcMonthEarnedPt({ ...base, exerciseLogs: [] })
    const withWalk = calcMonthEarnedPt({
      ...base,
      exerciseLogs: [{ log_date: '2026-11-10', points: calcExercisePoints({ type: 'walking', minutes: 30 }) }],
    })
    expect(withWalk - without).toBe(150)
  })
})

describe('過去の日の記録（10-7）', () => {
  it('今日・7日前はOK、8日前と明日はNG', () => {
    const today = '2026-11-08'
    expect(getRecordableDateRange(today)).toEqual({ min: '2026-11-01', max: '2026-11-08' })
    expect(isRecordableDate('2026-11-08', today)).toBe(true)
    expect(isRecordableDate('2026-11-01', today)).toBe(true)
    expect(isRecordableDate('2026-10-31', today)).toBe(false)
    expect(isRecordableDate('2026-11-09', today)).toBe(false)
  })

  it('月またぎ・年またぎ', () => {
    expect(getRecordableDateRange('2026-11-03')).toEqual({ min: '2026-10-27', max: '2026-11-03' })
    expect(isRecordableDate('2026-10-27', '2026-11-03')).toBe(true)
    expect(isRecordableDate('2026-10-26', '2026-11-03')).toBe(false)
    expect(addDaysToDateStr('2027-01-02', -7)).toBe('2026-12-26')
    expect(addDaysToDateStr('2026-10-31', 1)).toBe('2026-11-01')
    expect(addDaysToDateStr('2028-03-01', -1)).toBe('2028-02-29')
  })

  it('「11/7（土）」の表記', () => {
    expect(formatMonthDayWeekday('2026-11-07')).toBe('11/7（土）')
    expect(formatMonthDayWeekday('2026-11-08')).toBe('11/8（日）')
  })

  it('過去の日の記録は、その日の月の集計に入る（前月の日は今月に入らない）', () => {
    const mealLogs = [
      { log_date: '2026-10-30', slot: 'dinner' as const, choice: 'light' as const },
      { log_date: '2026-11-01', slot: 'lunch' as const, choice: 'light' as const },
    ]
    const exerciseLogs = [{ log_date: '2026-10-31', points: 150 }]
    const nov = calcMonthEarnedPt({ year: 2026, month: 11, today: '2026-11-03', mealLogs, exerciseLogs })
    expect(nov).toBe(150)
    const oct = calcMonthEarnedPt({ year: 2026, month: 10, today: '2026-11-03', mealLogs, exerciseLogs })
    expect(oct).toBe(150 + 150)
  })
})

describe('parseWeightInput（11-1）', () => {
  it('0.1kg単位に丸める。カンマも小数点として読む', () => {
    expect(parseWeightInput('103.24')).toBe(103.2)
    expect(parseWeightInput(' 98,7 ')).toBe(98.7)
  })
  it('空・数字でない・範囲外は null', () => {
    expect(parseWeightInput('')).toBeNull()
    expect(parseWeightInput('abc')).toBeNull()
    expect(parseWeightInput('29.9')).toBeNull()
    expect(parseWeightInput('300.1')).toBeNull()
  })
})

describe('calcWeightAverage（11-2）', () => {
  const w = (measured_at: string, weight_kg: number) => ({ measured_at, weight_kg })

  it('記録が飛び飛びでも、7日間にある記録だけで平均する', () => {
    const logs = [w('2026-11-01', 110), w('2026-11-02', 104), w('2026-11-05', 103), w('2026-11-08', 102)]
    // 11/8 を含む7日間 = 11/2〜11/8。11/1 は入らない
    const avg = calcWeightAverage(logs, '2026-11-08')
    expect(avg.count).toBe(3)
    expect(avg.avgKg).toBeCloseTo(103)
    expect(avg.isReference).toBe(false)
  })

  it('3件未満は参考値。0件なら null', () => {
    const logs = [w('2026-11-06', 103), w('2026-11-08', 102)]
    expect(calcWeightAverage(logs, '2026-11-08')).toEqual({ avgKg: 102.5, count: 2, isReference: true })
    expect(calcWeightAverage(logs, '2026-11-20')).toEqual({ avgKg: null, count: 0, isReference: true })
  })

  it('月をまたいでも直近7日間で数える（12/2 → 11/26〜12/2）', () => {
    const logs = [w('2026-11-25', 120), w('2026-11-26', 100), w('2026-11-30', 101), w('2026-12-02', 102)]
    const avg = calcWeightAverage(logs, '2026-12-02')
    expect(avg.count).toBe(3)
    expect(avg.avgKg).toBeCloseTo(101)
  })

  it('DBの numeric が文字列で返っても数値として平均する', () => {
    const logs = [{ measured_at: '2026-11-08', weight_kg: '102.4' as unknown as number }]
    expect(calcWeightAverage(logs, '2026-11-08').avgKg).toBeCloseTo(102.4)
  })
})

describe('calcWeekOverWeek（11-2）', () => {
  const w = (measured_at: string, weight_kg: number) => ({ measured_at, weight_kg })

  it('その日の7日平均 − 7日前の7日平均', () => {
    const logs = [
      w('2026-11-02', 104), w('2026-11-04', 104), w('2026-11-06', 104), // 11/1〜11/7 平均104
      w('2026-11-09', 103.6), w('2026-11-11', 103.6), w('2026-11-13', 103.6), // 11/8〜11/14 平均103.6
    ]
    const wow = calcWeekOverWeek(logs, '2026-11-14')
    expect(wow.diffKg).toBeCloseTo(-0.4)
    expect(wow.isReference).toBe(false)
  })

  it('どちらかの週に記録が無ければ null、どちらかが3件未満なら参考値', () => {
    const logs = [w('2026-11-06', 104), w('2026-11-09', 103), w('2026-11-11', 103), w('2026-11-13', 103)]
    expect(calcWeekOverWeek(logs, '2026-11-14').isReference).toBe(true)
    expect(calcWeekOverWeek(logs, '2026-11-14').diffKg).toBeCloseTo(-1)
    expect(calcWeekOverWeek(logs, '2026-11-20').diffKg).toBeNull()
  })
})

describe('formatWeightChange', () => {
  it('0.1kg単位で、記号を使わずに書く', () => {
    expect(formatWeightChange(-0.44)).toBe('0.4kg減')
    expect(formatWeightChange(0.2)).toBe('0.2kg増')
    expect(formatWeightChange(0.25)).toBe('0.3kg増')
    expect(formatWeightChange(-0.04)).toBe('変わらず')
    expect(formatWeightChange(-1.26)).not.toMatch(/[−\-+±]/)
  })
})

describe('月の割り直し（11-3）', () => {
  // 104kg・12ヶ月で15kg → ゲート1 −5.25kg（98.75kg）、ゲート2 −4.5kg（94.25kg）…
  // 上限 = min(750, 2800 − 2000) = 750kcal
  const plan = {
    start_date: '2026-11-08',
    period_months: 12,
    gates: calcGates(104, 15, 12).gates,
    tdee: 2800,
    bmr: 2000,
  }
  const avg = (avgKg: number | null, count = 7) => ({ avgKg, count, isReference: count < 3 })

  it('月初の7日平均は前月の最後の7日間（前月の最終日まで）', () => {
    expect(getMonthStartAverageDate(2027, 1)).toBe('2026-12-31')
    expect(getMonthStartAverageDate(2027, 3)).toBe('2027-02-28')
  })

  it('開始月は初回設定の値（保存しない）', () => {
    const t = decideMonthTargets(plan, 2026, 11, avg(103))
    expect(t.basis).toBe('start')
    expect(t.dailySaving).toEqual(calcPlanMonthTargets(plan, 2026, 11).dailySaving)
  })

  it('計画どおりのペースなら、計画どおりの値になる', () => {
    // 1ヶ月目で −1.75kg → 102.25kg。（102.25 − 98.75）÷ 残り2ヶ月 = 1.75kg
    const t = decideMonthTargets(plan, 2026, 12, avg(102.25))
    expect(t.basis).toBe('rebalanced')
    expect(t.monthlyTargetKg).toBeCloseTo(1.75)
    expect(t.dailySaving.savingKcal).toBe(calcPlanMonthTargets(plan, 2026, 12).dailySaving.savingKcal)
    expect(t.ahead).toBe(false)
  })

  it('ゲート1の2ヶ月目：月初の7日平均から目標kgを出す', () => {
    // （103.0 − 98.75）÷ 残り2ヶ月 = 2.125kg → 2.125 × 7200 ÷ 31日 = 493.5 → 494kcal
    const t = decideMonthTargets(plan, 2026, 12, avg(103))
    expect(t.monthNumber).toBe(2)
    expect(t.gateIndex).toBe(1)
    expect(t.gateEndTargetKg).toBeCloseTo(98.75)
    expect(t.remainingMonths).toBe(2)
    expect(t.monthlyTargetKg).toBeCloseTo(2.125)
    expect(t.dailySaving.savingKcal).toBe(494)
    expect(t.dailyIntakeKcal).toBe(2800 - 494)
    expect(t.startAvgKg).toBe(103)
  })

  it('ゲート2の1ヶ月目：ゲート2の終わりの目標体重 ÷ 残り3ヶ月', () => {
    const t = decideMonthTargets(plan, 2027, 2, avg(98.75))
    expect(t.gateIndex).toBe(2)
    expect(t.gateEndTargetKg).toBeCloseTo(94.25)
    expect(t.remainingMonths).toBe(3)
    expect(t.monthlyTargetKg).toBeCloseTo(1.5)
  })

  it('先行：目標kgが0以下なら1日の貯金0（維持）', () => {
    const t = decideMonthTargets(plan, 2026, 12, avg(98.5))
    expect(t.ahead).toBe(true)
    expect(t.monthlyTargetKg).toBeLessThan(0)
    expect(t.dailySaving.savingKcal).toBe(0)
    expect(t.dailySaving.capped).toBe(false)
    expect(t.dailyIntakeKcal).toBe(2800)
  })

  it('遅れて capped：上限で止め、届かない見込みkgを出す', () => {
    // ゲート1の最終月に104kgのまま → 5.25kg ÷ 1ヶ月 → 1219kcal/日 > 上限750
    const t = decideMonthTargets(plan, 2027, 1, avg(104))
    expect(t.dailySaving.capped).toBe(true)
    expect(t.dailySaving.savingKcal).toBe(750)
    expect(t.dailySaving.uncappedKcal).toBe(1219)
    // （1219 − 750）× 31日 × 1ヶ月 ÷ 7200
    expect(t.shortfallKg).toBeCloseTo((469 * 31) / 7200)
  })

  it('月初の7日平均が3件未満なら計画どおり', () => {
    const t = decideMonthTargets(plan, 2026, 12, avg(110, 2))
    expect(t.basis).toBe('plan')
    expect(t.dailySaving).toEqual(calcPlanMonthTargets(plan, 2026, 12).dailySaving)
    expect(t.startAvgCount).toBe(2)
  })

  it('期間を過ぎたら finished（貯金0）', () => {
    const t = decideMonthTargets(plan, 2027, 11, avg(90))
    expect(t.basis).toBe('finished')
    expect(t.dailySaving.savingKcal).toBe(0)
  })

  it('どの月を保存するか：開始月・期間後・まだ来ていない月は保存しない', () => {
    expect(getMonthTargetMode(plan, 2026, 11, '2026-12-03')).toBe('start')
    expect(getMonthTargetMode(plan, 2026, 12, '2026-12-03')).toBe('decide')
    expect(getMonthTargetMode(plan, 2027, 1, '2026-12-03')).toBe('provisional')
    expect(getMonthTargetMode(plan, 2027, 11, '2027-11-03')).toBe('finished')
  })

  it('保存した行から同じ値に戻せる', () => {
    const t = decideMonthTargets(plan, 2027, 1, avg(104))
    const row = { ...monthTargetsToRow(t, 'u1', 'g1'), id: 'r1', created_at: '' }
    const back = monthTargetsFromRow(plan, row)
    expect(back.dailySaving).toEqual(t.dailySaving)
    expect(back.dailyIntakeKcal).toBe(t.dailyIntakeKcal)
    expect(back.shortfallKg).toBeCloseTo(t.shortfallKg, 2)
    expect(back.basis).toBe('rebalanced')
    expect(() => monthTargetsToRow(decideMonthTargets(plan, 2026, 11, avg(104)), 'u1', 'g1')).toThrow()
  })

  it('先行の行を読み直しても ahead になる', () => {
    const t = decideMonthTargets(plan, 2026, 12, avg(98.5))
    const back = monthTargetsFromRow(plan, { ...monthTargetsToRow(t, 'u1', 'g1'), id: 'r1', created_at: '' })
    expect(back.ahead).toBe(true)
  })

  it('期間を延ばす：今の7日平均から目標まで上限ペースで何ヶ月か（3ヶ月単位）', () => {
    // 15kg ÷（650 × 30.4 ÷ 7200 ≒ 2.74kg/月）≒ 5.5ヶ月 → 6ヶ月
    expect(calcExtendedPeriodMonths(104, 89, 650)).toBe(6)
    expect(calcExtendedPeriodMonths(104, 89, 0)).toBeNull()
  })
})

describe('進捗チャート（11-4）', () => {
  const plan = {
    start_date: '2026-11-08',
    period_months: 12,
    start_weight_kg: 104,
    gates: calcGates(104, 15, 12).gates,
  }

  it('ゲートの終わり = 開始月から数えて3iヶ月目の月末', () => {
    expect(getPlanMonthEndDate('2026-11-08', 3)).toBe('2027-01-31')
    expect(getPlanMonthEndDate('2026-11-08', 6)).toBe('2027-04-30')
    expect(getPlanMonthEndDate('2026-11-08', 12)).toBe('2027-10-31')
    expect(getPlanMonthEndDate('2027-12-01', 3)).toBe('2028-02-29') // うるう年
  })

  it('目標ラインは開始点と各ゲートの終わりを結ぶ', () => {
    const line = buildTargetLine(plan)
    expect(line.map((p) => p.date)).toEqual(['2026-11-08', '2027-01-31', '2027-04-30', '2027-07-31', '2027-10-31'])
    expect(line[1].kg).toBeCloseTo(98.75)
    expect(line[2].kg).toBeCloseTo(94.25)
    expect(line[0].gateIndex).toBeNull()
    expect(line[4].gateIndex).toBe(4)
  })

  it('区切りと区切りの間は日数で直線に結んだ値', () => {
    const line = buildTargetLine(plan)
    // 開始〜ゲート1：84日で −5.25kg。42日目（12/20）はちょうど半分
    expect(daysBetween('2026-11-08', '2027-01-31')).toBe(84)
    expect(getTargetWeightOn(line, '2026-12-20')).toBeCloseTo(104 - 5.25 / 2)
    // ゲート1〜ゲート2（1/31〜4/30、89日で −4.5kg）の30日目
    expect(getTargetWeightOn(line, '2027-03-02')).toBeCloseTo(98.75 - (4.5 * 30) / 89)
    // 区切りの日はその目標体重。開始前・終了後は端の値
    expect(getTargetWeightOn(line, '2027-01-31')).toBeCloseTo(98.75)
    expect(getTargetWeightOn(line, '2026-11-01')).toBe(104)
    expect(getTargetWeightOn(line, '2028-01-01')).toBeCloseTo(89)
  })

  it('目標ラインとの差：マイナスなら先行', () => {
    const line = buildTargetLine(plan)
    const ahead = calcTargetGap(101.5, line, '2026-12-20')!
    expect(ahead.diffKg).toBeCloseTo(101.5 - 101.375)
    expect(ahead.ahead).toBe(false)
    expect(calcTargetGap(101, line, '2026-12-20')!.ahead).toBe(true)
    expect(calcTargetGap(null, line, '2026-12-20')).toBeNull()
  })
})

describe('ゲート達成・3%・5%（11-5）', () => {
  // 104kg：ゲート1 98.75kg、3% = 3.12kg（100.88kg）、5% = 5.2kg（98.8kg）
  const plan = { start_weight_kg: 104, gates: calcGates(104, 15, 12).gates }
  const avg = (avgKg: number, count = 7) => ({ avgKg, count, isReference: count < 3 })
  const kinds = (ms: { kind: string }[]) => ms.map((m) => m.kind)

  it('3%に達したら一言を出す', () => {
    const ms = detectNewMilestones(plan, avg(100.8), new Set())
    expect(kinds(ms)).toEqual(['loss3'])
    expect(ms[0].message).toContain('血糖値')
  })

  it('ゲートの終わりの目標体重以下でゲート達成。5%も同時に', () => {
    expect(kinds(detectNewMilestones(plan, avg(98.75), new Set(['loss3'])))).toEqual(['gate1', 'loss5'])
  })

  it('ゲート達成の一言は記号を使わない：「開始から 5.3kg 減った」', () => {
    const [gate] = detectNewMilestones(plan, avg(98.75), new Set(['loss3', 'loss5']))
    expect(gate.message).toBe('開始から 5.3kg 減った。この調子でいこう')
  })

  it('出したものは二度出さない', () => {
    expect(detectNewMilestones(plan, avg(98), new Set(['gate1', 'loss3', 'loss5']))).toEqual([])
  })

  it('参考値（3件未満）のときは出さない', () => {
    expect(detectNewMilestones(plan, avg(95, 2), new Set())).toEqual([])
  })

  it('まだ届いていなければ何も出さない', () => {
    expect(detectNewMilestones(plan, avg(101), new Set())).toEqual([])
  })
})

describe('食べものの辞書と例の合計kcal（13.2）', () => {
  it('辞書の kcal × 数量の合計', () => {
    expect(calcMealExampleKcal([{ id: 'onigiri_salmon', qty: 1 }, { id: 'cup_noodle', qty: 1 }])).toBe(180 + 350)
    expect(calcMealExampleKcal([{ id: 'rice', qty: 2 }, { id: 'miso_soup', qty: 1 }])).toBe(540)
    expect(calcMealExampleKcal([])).toBe(0)
  })

  it('内訳は「名前 + 数量 + 単位」と、その行のkcal', () => {
    expect(buildMealExampleBreakdown([{ id: 'onigiri_salmon', qty: 1 }, { id: 'karaage', qty: 2 }])).toEqual([
      { id: 'onigiri_salmon', label: 'おにぎり（鮭）1個', kcal: 180 },
      { id: 'karaage', label: '唐揚げ（5個）2皿', kcal: 700 },
    ])
  })

  it('例はすべて辞書にある id と1以上の数量でできている', () => {
    for (const m of MEAL_EXAMPLES) {
      expect(m.items.length, m.name).toBeGreaterThan(0)
      for (const i of m.items) {
        expect(FOOD_ITEM_MAP[i.id], `${m.name} ${i.id}`).toBeDefined()
        expect(i.qty).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it('チートのアイテム表も辞書の kcal を使う', () => {
    for (const item of CHEAT_ITEMS) {
      expect(item.foodId).toBeDefined()
      expect(item.kcal).toBe(FOOD_ITEM_MAP[item.foodId!].kcal)
    }
  })

  it('50kcal単位の切り上げ', () => {
    expect(roundUpKcal(1049)).toBe(1050)
    expect(roundUpKcal(1050)).toBe(1050)
    expect(roundUpKcal(1051)).toBe(1100)
    expect(roundUpKcal(1001)).toBe(1050)
  })
})

describe('月初めからの体重の変化（13.4）', () => {
  const w = (measured_at: string, weight_kg: number) => ({ measured_at, weight_kg })
  // 基準：11/2〜11/8 の記録の平均。いま：今日までの7日間
  const base = [w('2026-11-02', 103.0), w('2026-11-03', 102.8), w('2026-11-05', 102.6)] // 平均 102.8

  it('記録が足りないとき・期間が重なるときは null', () => {
    expect(calcMonthWeightChange([], '2026-11-20')).toBeNull()
    // いまの期間の記録が2件
    expect(calcMonthWeightChange([...base, w('2026-11-18', 102.0), w('2026-11-20', 102.0)], '2026-11-20')).toBeNull()
    // 基準の期間の記録が2件
    expect(
      calcMonthWeightChange([...base.slice(0, 2), w('2026-11-15', 102), w('2026-11-17', 102), w('2026-11-20', 102)], '2026-11-20')
    ).toBeNull()
    // 月の初め：いまの期間（11/4〜11/10）が基準（11/2〜11/8）と重なる
    expect(calcMonthWeightChange([...base, w('2026-11-09', 102), w('2026-11-10', 102), w('2026-11-07', 102)], '2026-11-10')).toBeNull()
    // 前の月の記録は基準に使わない
    expect(calcMonthWeightChange([w('2026-10-30', 104), w('2026-10-31', 104), w('2026-11-01', 104)], '2026-11-20')).toBeNull()
  })

  it('減・増・変わらず（0.1kg未満）', () => {
    const now = (kg: number) => [w('2026-11-16', kg), w('2026-11-18', kg), w('2026-11-20', kg)]
    const down = calcMonthWeightChange([...base, ...now(102.4)], '2026-11-20')
    expect(down).toBeCloseTo(-0.4)
    expect(describeMonthWeightChange(down!)).toBe('これだけ食べて、月初めから0.4kg減')
    const up = calcMonthWeightChange([...base, ...now(103.0)], '2026-11-20')
    expect(describeMonthWeightChange(up!)).toBe('これだけ食べて、月初めから0.2kg増')
    const same = calcMonthWeightChange([...base, ...now(102.85)], '2026-11-20')
    expect(describeMonthWeightChange(same!)).toBe('これだけ食べて、月初めから変わらず')
    expect(describeMonthWeightChange(-0.099)).toBe('これだけ食べて、月初めから変わらず')
    expect(describeMonthWeightChange(-0.1)).toBe('これだけ食べて、月初めから0.1kg減')
  })

  it('基準とつながる最初の日：基準の終わりの次の日から「いま」を出せる', () => {
    // 基準 11/2〜11/8、いま 11/9〜11/15（today = 11/15）
    const logs = [...base, w('2026-11-09', 102.5), w('2026-11-12', 102.5), w('2026-11-15', 102.5)]
    expect(calcMonthWeightChange(logs, '2026-11-15')).toBeCloseTo(-0.3)
    expect(calcMonthWeightChange(logs, '2026-11-14')).toBeNull()
  })
})

describe('ログ（14.3）', () => {
  const meal = (log_date: string, slot: 'morning' | 'lunch' | 'dinner', choice: 'light' | 'normal' | 'hearty'): MealLogRow => ({
    id: `${log_date}:${slot}`,
    user_id: 'u',
    log_date,
    slot,
    choice,
    created_at: `${log_date}T00:00:00Z`,
  })
  const ex = (
    id: string,
    log_date: string,
    type: ExerciseLogRow['exercise_type'],
    amount: number,
    points: number
  ): ExerciseLogRow => ({
    id,
    user_id: 'u',
    log_date,
    exercise_type: type,
    minutes: type === 'steps' ? null : amount,
    steps: type === 'steps' ? amount : null,
    points,
    created_at: `${log_date}T01:00:00Z`,
  })

  it('ビール換算：生ビール中ジョッキ（200kcal）で割って切り捨て', () => {
    expect(calcBeerEquivalent(0)).toBe(0)
    expect(calcBeerEquivalent(199)).toBe(0) // 1杯未満
    expect(calcBeerEquivalent(200)).toBe(1)
    expect(calcBeerEquivalent(1050)).toBe(5) // 5.25 → 5
  })

  it('うごための合計時間：歩数で記録したものは分に含めない', () => {
    const logs = [
      ex('a', '2026-11-03', 'walking', 30, 150),
      ex('b', '2026-11-04', 'steps', 8000, 280),
      ex('c', '2026-11-05', 'running', 20, 200),
      ex('d', '2026-10-31', 'walking', 60, 300),
    ]
    expect(calcExerciseMinutes(logs, '2026-11-01', '2026-11-10')).toBe(50)
  })

  it('うごための表記', () => {
    expect(formatExerciseLog(ex('a', '2026-11-03', 'walking', 30, 150))).toBe('ウォーキング30分')
    expect(formatExerciseLog(ex('b', '2026-11-03', 'steps', 8000, 280))).toBe('8,000歩')
  })

  it('一覧：14日分・新しい日が上・記録がない日は出さない', () => {
    const meals = [
      meal('2026-11-10', 'dinner', 'light'),
      meal('2026-11-10', 'morning', 'light'),
      meal('2026-11-10', 'lunch', 'normal'),
      meal('2026-11-09', 'lunch', 'hearty'),
      meal('2026-10-27', 'morning', 'light'), // 14日より前
      meal('2026-10-28', 'morning', 'light'), // 14日目（今日を含む）
    ]
    const exercises = [ex('e1', '2026-11-08', 'walking', 30, 150)]
    const days = buildLogDays({ today: '2026-11-10', mealLogs: meals, exerciseLogs: exercises, filter: 'all' })
    expect(days.map((d) => d.date)).toEqual(['2026-11-10', '2026-11-09', '2026-11-08', '2026-10-28'])
    expect(days[1].entries.map((e) => [e.kind, e.kcal])).toEqual([['cheat', 300]]) // 品なしの🔥チート
    expect(days[0].entries.map((e) => (e.kind === 'meal' ? e.log.slot : e.kind))).toEqual(['morning', 'dinner'])
    expect(days[0].entries[0].kcal).toBe(150)
    expect(buildLogDays({ today: '2026-11-10', mealLogs: meals, exerciseLogs: exercises, filter: 'meal' }).map((d) => d.date)).toEqual([
      '2026-11-10',
      '2026-10-28',
    ])
    expect(buildLogDays({ today: '2026-11-10', mealLogs: meals, exerciseLogs: exercises, filter: 'exercise' }).map((d) => d.date)).toEqual([
      '2026-11-08',
    ])
  })

  it('チートの行も出す（食事 → 追加チートの順）。食事のチートがある食事のメシためは出さない', () => {
    const slotTargets = [
      { slot: 'morning' as const, kcal: 500 },
      { slot: 'lunch' as const, kcal: 700 },
      { slot: 'dinner' as const, kcal: 800 },
    ]
    const cheat = (over: Partial<MonthlyWantRow>): MonthlyWantRow => ({
      id: over.label ?? 'c', user_id: 'u', kind: 'other', scheduled_date: '2026-11-10', times_per_week: null,
      label: null, is_active: true, created_at: '2026-11-01T00:00:00Z',
      cheat_type: 'addon', replace_slot: null, items: null, total_kcal: 280, ...over,
    })
    const wants = [
      cheat({ label: 'ビール500ml×2' }),
      cheat({ label: 'ラーメン', cheat_type: 'replace', replace_slot: 'lunch', total_kcal: 1000 }),
      cheat({ label: '先の予定', scheduled_date: '2026-11-12' }),
    ]
    const days = buildLogDays({
      today: '2026-11-10',
      mealLogs: [meal('2026-11-10', 'lunch', 'light'), meal('2026-11-10', 'dinner', 'light')],
      exerciseLogs: [],
      wants,
      slotTargets,
      filter: 'all',
    })
    expect(days).toHaveLength(1)
    expect(days[0].entries.map((e) => [e.kind, e.kcal])).toEqual([
      ['cheat', 300], // 昼のラーメン 1000 − 700
      ['meal', 150], // 夜のメシため
      ['cheat', 280], // 追加チート
    ])
    expect(buildLogDays({ today: '2026-11-10', mealLogs: [], exerciseLogs: [], wants, slotTargets, filter: 'meal' })).toEqual([])
  })
})

describe('体重チャート：チートの累計（14.4）', () => {
  const slotTargets = [
    { slot: 'morning' as const, kcal: 500 },
    { slot: 'lunch' as const, kcal: 700 },
    { slot: 'dinner' as const, kcal: 800 },
  ]
  const want = (over: Partial<MonthlyWantRow>): MonthlyWantRow => ({
    id: Math.random().toString(36).slice(2),
    user_id: 'u',
    kind: 'other',
    scheduled_date: null,
    times_per_week: null,
    label: 'チート',
    is_active: true,
    created_at: '2026-11-01T00:00:00Z',
    cheat_type: 'addon',
    replace_slot: null,
    items: [{ genre: 'cake', name: 'ショートケーキ', kcal: 350, qty: 1 }],
    total_kcal: 350,
    ...over,
  })
  const hearty = (log_date: string, slot: 'morning' | 'lunch' | 'dinner' = 'dinner') => ({ log_date, slot, choice: 'hearty' as const })

  it('日付のあるチートと品なしの🔥チートを日付に。今日より先・期間より前は数えない', () => {
    const events = buildCheatEvents({
      wants: [
        want({ scheduled_date: '2026-11-03' }),
        want({ scheduled_date: '2026-11-20' }), // 今日より先
        want({ scheduled_date: '2026-10-30' }), // 期間より前
        want({ times_per_week: 1 }), // 週◯回は棒に入れない
      ],
      mealLogs: [hearty('2026-11-05'), hearty('2026-11-12')],
      slotTargets,
      from: '2026-11-01',
      today: '2026-11-10',
    })
    expect(events.map((e) => [e.date, e.costPt, e.emoji])).toEqual([
      ['2026-11-03', 350, '🍰'],
      ['2026-11-05', 300, '🔥'],
    ])
  })

  it('品つきの食事のチートがある食事の🔥チート300は数えない', () => {
    const events = buildCheatEvents({
      wants: [want({ scheduled_date: '2026-11-05', cheat_type: 'replace', replace_slot: 'dinner', total_kcal: 1200 })],
      mealLogs: [hearty('2026-11-05', 'dinner')],
      slotTargets,
      from: '2026-11-01',
      today: '2026-11-10',
    })
    expect(events.map((e) => e.costPt)).toEqual([400]) // 1200 − 夜の目安800
  })

  it('棒は階段状の累計。今日より先は null、週◯回は数えない', () => {
    const chart = buildCheatWeightChart({
      period: 'month',
      today: '2026-11-10',
      weightLogs: [],
      wants: [want({ scheduled_date: '2026-11-03' }), want({ times_per_week: 2, created_at: '2026-10-05T00:00:00Z' })],
      mealLogs: [hearty('2026-11-05')],
      slotTargets,
    })
    expect(chart.from).toBe('2026-11-01')
    expect(chart.to).toBe('2026-11-30')
    expect(chart.bars).toHaveLength(30)
    expect(chart.bars.slice(0, 6).map((b) => b.cumulativeKcal)).toEqual([0, 0, 350, 350, 650, 650])
    expect(chart.bars[9].cumulativeKcal).toBe(650) // 今日
    expect(chart.bars[10].cumulativeKcal).toBeNull() // 明日
    expect(chart.maxKcal).toBe(650)
    expect(chart.totalKcal).toBe(650)
    expect(chart.yMin).toBeNull() // 体重の記録なし
  })

  it('はじめてから：最初に体重を記録した日から、週ごとの累計と週の平均', () => {
    const w = (measured_at: string, weight_kg: number) => ({ measured_at, weight_kg })
    const chart = buildCheatWeightChart({
      period: 'all',
      today: '2026-11-10', // 火曜
      weightLogs: [w('2026-10-28', 104), w('2026-10-30', 103), w('2026-11-03', 103.5), w('2026-11-10', 102)],
      wants: [want({ scheduled_date: '2026-11-03' }), want({ scheduled_date: '2026-10-20' })],
      mealLogs: [hearty('2026-10-29')],
      slotTargets,
    })
    expect(chart.from).toBe('2026-10-28') // 水曜
    expect(chart.bars.map((b) => [b.from, b.to])).toEqual([
      ['2026-10-28', '2026-11-01'],
      ['2026-11-02', '2026-11-08'],
      ['2026-11-09', '2026-11-10'],
    ])
    expect(chart.bars.map((b) => b.cumulativeKcal)).toEqual([300, 650, 650]) // 10/20 は期間より前
    expect(chart.weightPoints.map((p) => [p.index, p.kg])).toEqual([
      [0, 103.5],
      [1, 103.5],
      [2, 102],
    ])
  })
})

describe('体重の縦の範囲（14.4）', () => {
  it('±2kg に収まるときは中心 ± 2kg', () => {
    expect(calcWeightYRange([103, 102.1, 101.5], 103)).toEqual({ yMin: 101, yMax: 105 })
  })

  it('外れる値があるときだけ、収まるように広げる', () => {
    const r = calcWeightYRange([103, 100.5], 103)
    expect(r.yMin).toBeCloseTo(100.3)
    expect(r.yMax).toBe(105)
    const up = calcWeightYRange([103, 105.6], 103)
    expect(up.yMin).toBe(101)
    expect(up.yMax).toBeCloseTo(105.8)
  })
})

describe('期間を指定した体重変化（14.4）', () => {
  const w = (measured_at: string, weight_kg: number) => ({ measured_at, weight_kg })
  const oct = [w('2026-10-01', 105), w('2026-10-02', 105), w('2026-10-04', 105)] // はじめての7日間 平均105
  const novBase = [w('2026-11-01', 103.5), w('2026-11-02', 103.4), w('2026-11-03', 103.3)] // 今月の基準 103.4
  const now = [w('2026-11-14', 103.0), w('2026-11-15', 103.0), w('2026-11-16', 103.0)]
  const logs = [...oct, ...novBase, ...now]

  it('今月：月の最初の記録からの7日間が基準', () => {
    expect(calcWeightChangeInRange(logs, '2026-11-01', '2026-11-16')).toBeCloseTo(-0.4)
    expect(calcMonthWeightChange(logs, '2026-11-16')).toBeCloseTo(-0.4)
  })

  it('はじめてから：最初に体重を記録した日からの7日間が基準', () => {
    const diff = calcWeightChangeInRange(logs, '2026-10-01', '2026-11-16')
    expect(diff).toBeCloseTo(-2.0)
    expect(describeWeightChangeShort(diff!)).toBe('体重 2.0kg減')
  })

  it('記録が足りないときは null', () => {
    expect(calcWeightChangeInRange([], '2026-10-01', '2026-11-16')).toBeNull()
    expect(calcWeightChangeInRange([...oct, w('2026-11-16', 103)], '2026-10-01', '2026-11-16')).toBeNull()
    expect(calcWeightChangeInRange(logs, '2026-11-01', '2026-11-05')).toBeNull() // 基準と重なる
  })

  it('表記：0.1kg未満は「変わらず」', () => {
    expect(describeWeightChangeShort(0.05)).toBe('体重 変わらず')
    expect(describeWeightChangeShort(0.2)).toBe('体重 0.2kg増')
  })
})

describe('体重が上がった日のひと言（15.3）', () => {
  const w = (measured_at: string, weight_kg: number) => ({ measured_at, weight_kg })
  // 11/10〜11/16 に 100kg が3件
  const base = [w('2026-11-10', 100), w('2026-11-13', 100), w('2026-11-16', 100)]
  const input = (over: Partial<Parameters<typeof shouldShowWeightReassurance>[0]>) => ({
    logs: base,
    date: '2026-11-17',
    weightKg: 100.5,
    onPace: true,
    risingThreeWeeks: false,
    ...over,
  })

  it('前日までの7日間の平均より0.5kg以上高く、順調なら出す', () => {
    expect(shouldShowWeightReassurance(input({}))).toBe(true)
    expect(shouldShowWeightReassurance(input({ weightKg: 100.4 }))).toBe(false)
  })

  it('その日の記録は平均に含めない（保存後の記録を渡しても同じ）', () => {
    expect(shouldShowWeightReassurance(input({ logs: [...base, w('2026-11-17', 100.5)] }))).toBe(true)
  })

  it('前日までの7日間の記録が3件未満なら出さない（8日前の記録は数えない）', () => {
    const logs = [w('2026-11-09', 100), w('2026-11-13', 100), w('2026-11-16', 100)]
    expect(shouldShowWeightReassurance(input({ logs }))).toBe(false)
    expect(shouldShowWeightReassurance(input({ logs: [] }))).toBe(false)
  })

  it('順調でないとき・3週続けて増えているときは出さない', () => {
    expect(shouldShowWeightReassurance(input({ onPace: false }))).toBe(false)
    expect(shouldShowWeightReassurance(input({ risingThreeWeeks: true }))).toBe(false)
  })

  it('過去の日に保存したときは、その日の前日までの7日間で見る', () => {
    const logs = [w('2026-11-05', 100), w('2026-11-07', 100), w('2026-11-09', 100), w('2026-11-14', 103)]
    expect(shouldShowWeightReassurance(input({ logs, date: '2026-11-10', weightKg: 100.6 }))).toBe(true)
  })
})

describe('3週続けて増えている（15.3）', () => {
  // 毎日記録。7日ごとに step kg ずつ上がる（前週比 = step）
  const daily = (from: string, days: number, kgAt: (i: number) => number) =>
    Array.from({ length: days }, (_, i) => ({ measured_at: addDaysToDateStr(from, i), weight_kg: kgAt(i) }))
  const today = '2026-11-28'
  const from = addDaysToDateStr(today, -27) // 14日前の前週比まで出せる4週間

  it('今日・7日前・14日前の前週比がどれも0.1kg以上の増なら true', () => {
    const logs = daily(from, 28, (i) => 100 + Math.floor(i / 7) * 0.1)
    expect(isWeightRisingThreeWeeks(logs, today)).toBe(true)
  })

  it('四捨五入で0.1kgに届かない週があれば false', () => {
    const logs = daily(from, 28, (i) => 100 + Math.floor(i / 7) * 0.04)
    expect(isWeightRisingThreeWeeks(logs, today)).toBe(false)
  })

  it('1回でも減っている・変わらずの週があれば false', () => {
    const steps = [0, 0.2, 0.2, 0.2]
    const steps2 = [0, 0.2, 0, 0.2]
    const kg = (s: number[]) => (i: number) => 100 + s.slice(0, Math.floor(i / 7) + 1).reduce((a, b) => a + b, 0)
    expect(isWeightRisingThreeWeeks(daily(from, 28, kg(steps)), today)).toBe(true)
    expect(isWeightRisingThreeWeeks(daily(from, 28, kg(steps2)), today)).toBe(false)
  })

  it('参考値（どれかの7日間が3件未満）や記録が足りないときは false', () => {
    const logs = daily(from, 28, (i) => 100 + Math.floor(i / 7) * 0.2).filter((l, i) => i >= 6 || i === 0) // 最初の7日間は2件だけ
    expect(isWeightRisingThreeWeeks(logs, today)).toBe(false)
    expect(isWeightRisingThreeWeeks(daily(addDaysToDateStr(today, -20), 21, (i) => 100 + i * 0.1), today)).toBe(false)
    expect(isWeightRisingThreeWeeks([], today)).toBe(false)
  })
})

describe('◯月のチート（16章 v2.6）', () => {
  // 2026-11 は30日。朝500・昼700・夜800
  const slotTargets = [
    { slot: 'morning' as const, kcal: 500 },
    { slot: 'lunch' as const, kcal: 700 },
    { slot: 'dinner' as const, kcal: 800 },
  ]
  let seq = 0
  const want = (over: Partial<MonthlyWantRow>): MonthlyWantRow => ({
    id: `w${seq++}`,
    user_id: 'u',
    kind: 'other',
    scheduled_date: null,
    times_per_week: null,
    label: null,
    is_active: true,
    created_at: `2026-11-01T00:00:${String(seq).padStart(2, '0')}Z`,
    cheat_type: 'addon',
    replace_slot: null,
    items: null,
    total_kcal: 280,
    ...over,
  })
  // 食事のチート（品つき）
  const mealCheat = (date: string, slot: 'morning' | 'lunch' | 'dinner', total: number, label = '焼肉') =>
    want({ scheduled_date: date, cheat_type: 'replace', replace_slot: slot, total_kcal: total, label })
  // 追加チート
  const extra = (date: string, total: number, label = 'ビール×2') => want({ scheduled_date: date, total_kcal: total, label })
  const log = (log_date: string, slot: 'morning' | 'lunch' | 'dinner', choice: 'light' | 'normal' | 'hearty') => ({
    log_date,
    slot,
    choice,
  })
  // メシため n 回（その日から1日ずつ、夜に）
  const lights = (from: string, n: number) =>
    Array.from({ length: n }, (_, i) => log(addDaysToDateStr(from, i), 'dinner', 'light'))
  const status = (over: Partial<Parameters<typeof calcMonthCheatStatus>[0]>) =>
    calcMonthCheatStatus({
      year: 2026,
      month: 11,
      today: '2026-11-20',
      wants: [],
      mealLogs: [],
      exerciseLogs: [],
      slotTargets,
      ...over,
    })

  describe('食べた分', () => {
    const list = (wants: MonthlyWantRow[], mealLogs: ReturnType<typeof log>[] = [], to = '2026-11-20') =>
      listCheatsInRange({ wants, mealLogs, slotTargets, from: '2026-11-01', to })

    it('食事のチートは 合計 − その食事の目安（下限0）、追加チートは合計そのまま', () => {
      expect(list([mealCheat('2026-11-03', 'dinner', 1200)]).map((c) => c.costKcal)).toEqual([400])
      expect(list([mealCheat('2026-11-03', 'dinner', 500)]).map((c) => c.costKcal)).toEqual([0])
      expect(list([extra('2026-11-03', 280)]).map((c) => c.costKcal)).toEqual([280])
      expect(getCheatPlace({ cheat_type: 'replace', replace_slot: null })).toBe('dinner')
      expect(getCheatPlace({ cheat_type: 'addon', replace_slot: null })).toBe('extra')
      expect(getCheatPlace({ cheat_type: null, replace_slot: null })).toBe('extra')
    })

    it('品を選ばなかった🔥チートは300。同じ食事に品つきのチートがあれば数えない', () => {
      expect(list([], [log('2026-11-05', 'dinner', 'hearty')]).map((c) => [c.kind, c.costKcal])).toEqual([['hearty', 300]])
      const both = list([mealCheat('2026-11-05', 'dinner', 1200)], [log('2026-11-05', 'dinner', 'hearty')])
      expect(both.map((c) => [c.kind, c.costKcal])).toEqual([['cheat', 400]])
      // 同じ日の昼の🔥チートは数える
      expect(list([mealCheat('2026-11-05', 'dinner', 1200)], [log('2026-11-05', 'lunch', 'hearty')])).toHaveLength(2)
    })

    it('今日の予定のチートは数える。明日以降は数えない', () => {
      const s = status({ wants: [extra('2026-11-20', 280), extra('2026-11-21', 500)] })
      expect(s.eatenKcal).toBe(280)
      expect(s.planned.map((p) => p.cheat.date)).toEqual(['2026-11-21'])
    })

    it('頻度ベースのチート・削除したチートはコストに数えない', () => {
      const s = status({ wants: [want({ times_per_week: 3, total_kcal: 500 }), { ...extra('2026-11-03', 280), is_active: false }] })
      expect(s.eatenKcal).toBe(0)
      expect(s.entries).toHaveLength(0)
    })
  })

  describe('なかったことにする順番', () => {
    it('持ち越しが先、日付順、同じ日は朝→昼→夜→追加チート', () => {
      const s = status({
        today: '2026-11-05',
        wants: [
          extra('2026-11-04', 100, 'お菓子'),
          mealCheat('2026-11-04', 'dinner', 1000, '焼肉'),
          extra('2026-11-02', 200, 'ケーキ'),
          mealCheat('2026-11-04', 'morning', 700, 'パンケーキ'),
          extra('2026-10-20', 300, '10月の分'),
        ],
        mealLogs: [log('2026-11-04', 'lunch', 'hearty')],
      })
      expect(s.entries.map((e) => getCheatName(e.cheat))).toEqual([
        '先月の分',
        'ケーキ',
        'パンケーキ',
        '4日の昼のチート',
        '焼肉',
        'お菓子',
      ])
    })

    it('貯めた分を先頭から当て、全額に届いたものが「なかったことに」', () => {
      const s = status({
        wants: [extra('2026-11-02', 200, 'ケーキ'), extra('2026-11-05', 300, 'ポテト')],
        mealLogs: lights('2026-11-06', 2), // 300
      })
      expect(s.entries.map((e) => e.cleared)).toEqual([true, false])
      expect(s.clearedKcal).toBe(300)
    })
  })

  describe('まだの分・余り・メシための回数', () => {
    it('まだの分 = 食べた分 − 貯めた分、回数は切り上げ', () => {
      const s = status({ wants: [extra('2026-11-02', 500)], mealLogs: lights('2026-11-03', 1) })
      expect(s.savedKcal).toBe(150)
      expect(s.pendingKcal).toBe(350)
      expect(s.spareKcal).toBe(0)
      expect(s.tamemeshiNeeded).toBe(3)
    })

    it('余り = 貯めた分 − 食べた分。うごためも貯めた分に入る', () => {
      const s = status({
        wants: [extra('2026-11-02', 200)],
        mealLogs: lights('2026-11-03', 3),
        exerciseLogs: [{ log_date: '2026-11-04', points: 210 }],
      })
      expect(s.savedKcal).toBe(660)
      expect(s.spareKcal).toBe(460)
      expect(s.pendingKcal).toBe(0)
      expect(s.tamemeshiNeeded).toBe(0)
    })

    it('食事のチートがある食事のメシためは貯めた分に入れない', () => {
      const s = status({ wants: [mealCheat('2026-11-03', 'dinner', 1200)], mealLogs: [log('2026-11-03', 'dinner', 'light')] })
      expect(s.savedKcal).toBe(0)
    })
  })

  describe('予定の準備', () => {
    it('余りで足りれば準備OK', () => {
      const s = status({ wants: [mealCheat('2026-11-28', 'dinner', 1000)], mealLogs: lights('2026-11-01', 2) })
      expect(s.planned).toHaveLength(1)
      expect(s.planned[0].ready).toBe(true)
      expect(describePlannedLine(s.planned[0])).toBe('28日の焼肉は、もう準備OK')
    })

    it('足りなければ足りない分を kcal で出す', () => {
      const s = status({ wants: [mealCheat('2026-11-28', 'dinner', 1250)], mealLogs: lights('2026-11-01', 1) })
      expect(s.planned[0].shortKcal).toBe(300)
      expect(s.planned[0].tamemeshiNeeded).toBe(2)
      expect(describePlannedLine(s.planned[0])).toBe('28日の焼肉まで、あと300kcal')
    })

    it('まだの分があるときは、その分も足りない分に入る', () => {
      const s = status({ wants: [extra('2026-11-02', 150), extra('2026-11-25', 150, '予定')] })
      expect(s.planned[0].shortKcal).toBe(300)
    })

    it('予定が複数：日付順に余りを当てていく。翌月の予定は対象にしない', () => {
      const s = status({
        wants: [
          extra('2026-11-28', 300, '焼肉'),
          extra('2026-11-22', 200, 'ケーキ'),
          extra('2026-12-02', 100, '12月の予定'),
        ],
        mealLogs: lights('2026-11-01', 2), // 余り300
      })
      expect(s.planned.map((p) => [getCheatName(p.cheat), p.ready, p.shortKcal])).toEqual([
        ['ケーキ', true, 0],
        ['焼肉', false, 200],
      ])
    })
  })

  describe('持ち越し（16-追記 v2.6.1）', () => {
    const octCheat = extra('2026-10-25', 600, '10月の飲み会')
    const base = { wants: [octCheat], mealLogs: lights('2026-10-26', 2) } // 10月：600 − 300 = 300 のまだの分
    const carry = (over: Partial<Parameters<typeof calcCarryover>[0]>) =>
      calcCarryover({ year: 2026, month: 11, today: '2026-11-05', slotTargets, wants: [], mealLogs: [], exerciseLogs: [], ...over })

    it('月末のまだの分が翌月に「先月の分」として入る', () => {
      expect(carry(base)).toEqual({ kcal: 300 })
      const s = status({ today: '2026-11-05', ...base })
      expect(s.carryoverKcal).toBe(300)
      expect(s.eatenKcal).toBe(300)
      expect(s.stage).toBe('pending')
      expect(getCheatName(s.entries[0].cheat)).toBe('先月の分')
      expect(hasMonthCheats(s)).toBe(false)
    })

    it('8日以降も残り、月末までのメシため・うごためで当てられる', () => {
      const day20 = status({ today: '2026-11-20', ...base })
      expect(day20.carryoverKcal).toBe(300)
      expect(day20.pendingKcal).toBe(300)
      const mealLogs = [...base.mealLogs, ...lights('2026-11-25', 1)]
      const exerciseLogs = [{ log_date: '2026-11-28', points: 150 }]
      const day30 = status({ today: '2026-11-30', wants: base.wants, mealLogs, exerciseLogs })
      expect(day30.carryoverKcal).toBe(300)
      expect(day30.pendingKcal).toBe(0)
      expect(day30.entries[0].cleared).toBe(true)
    })

    it('翌月末に残った持ち越しは、翌々月に入らない', () => {
      // 10月のまだの分300が11月に入り、11月は貯めた分0 → 12月には持ち越さない
      const dec = calcMonthCheatStatus({ year: 2026, month: 12, today: '2026-12-03', slotTargets, exerciseLogs: [], ...base })
      expect(dec.carryoverKcal).toBe(0)
      expect(dec.entries).toHaveLength(0)
    })

    it('持ち越す量 = max(0, その月のチート − max(0, 貯めた分 − 前月からの持ち越し))', () => {
      // 10月→11月に300持ち越し。11月のチート500
      const nov = extra('2026-11-10', 500, '11月の飲み会')
      const dec = (mealLogs: { log_date: string; slot: 'morning' | 'lunch' | 'dinner'; choice: 'light' | 'normal' | 'hearty' }[]) =>
        calcCarryover({ year: 2026, month: 12, today: '2026-12-03', slotTargets, wants: [octCheat, nov], exerciseLogs: [], mealLogs: [...base.mealLogs, ...mealLogs] })
      // 持ち越しを返しきれなかった月：11月に150 → 500 − max(0, 150 − 300) = 500
      expect(dec(lights('2026-11-11', 1))).toEqual({ kcal: 500 })
      // ちょうど返しきった月：11月に300 → 500 − 0 = 500
      expect(dec(lights('2026-11-11', 2))).toEqual({ kcal: 500 })
      // 余りがあった月：11月に600 → 500 − 300 = 200
      expect(dec(lights('2026-11-11', 4))).toEqual({ kcal: 200 })
      // 11月のチートを全部返せた：11月に900 → 0
      expect(dec(lights('2026-11-11', 6))).toEqual({ kcal: 0 })
    })

    it('余りは持ち越さない', () => {
      const spare = status({ today: '2026-11-03', wants: [extra('2026-10-25', 100)], mealLogs: lights('2026-10-26', 3) })
      expect(spare.carryoverKcal).toBe(0)
      expect(spare.savedKcal).toBe(0)
      expect(spare.eatenKcal).toBe(0)
    })

    it('1月は前の年の12月から持ち越す', () => {
      const c = calcCarryover({
        year: 2027, month: 1, today: '2027-01-02', slotTargets, exerciseLogs: [], mealLogs: [], wants: [extra('2026-12-31', 280)],
      })
      expect(c.kcal).toBe(280)
    })

    it('読み込み開始日は3か月前の月の初日', () => {
      expect(getCheatLoadFrom(2026, 11)).toBe('2026-08-01')
      expect(getCheatLoadFrom(2027, 2)).toBe('2026-11-01')
    })
  })

  describe('カード（16-追記 v2.6.2）', () => {
    const item = (genre: string, name: string, kcal: number, qty = 1) => ({ genre, name, kcal, qty })
    const withItems = (date: string, items: ReturnType<typeof item>[]) =>
      want({ scheduled_date: date, items, total_kcal: items.reduce((x, i) => x + i.kcal * i.qty, 0) })

    describe('換算', () => {
      it('その月にいちばん多く（kcal×数量で）食べた品で換算し、四捨五入して「約」', () => {
        const s = status({
          wants: [
            withItems('2026-11-02', [item('alcohol', 'ビール350ml', 140, 3)]), // 420
            withItems('2026-11-05', [item('ramen', '家系', 950)]), // 950
            withItems('2026-11-09', [item('alcohol', 'ビール350ml', 140, 2)]), // 280 → ビール 700
          ],
        })
        // ラーメン（家系）が950でいちばん多い。合計1,650 ÷ 950 = 1.7 → 約2杯
        expect(pickCheatEquivalent(s)).toEqual({ name: '家系ラーメン', unit: '杯', count: 2, drink: false })
      })

      it('お酒のジャンルなら「飲んで」「飲みました」', () => {
        const s = status({ wants: [withItems('2026-11-02', [item('alcohol', 'ビール350ml', 140, 40)])] })
        const eq = pickCheatEquivalent(s)
        expect(eq).toEqual({ name: 'ビール', unit: '缶', count: 40, drink: true })
        expect(describeCheatHeadline(eq, -0.4)).toBe('ビール約40缶ぶん飲んで、月初めから0.4kg減')
        expect(describeCheatHeadline(eq, 0.3)).toBe('ビール約40缶ぶん飲みました')
        expect(describeCheatHeadline(eq, 0)).toBe('ビール約40缶ぶん飲んで、体重はそのまま')
      })

      it('品なしの🔥チートだけならラーメンで換算', () => {
        const s = status({ mealLogs: [log('2026-11-02', 'dinner', 'hearty'), log('2026-11-03', 'dinner', 'hearty')] })
        expect(pickCheatEquivalent(s)).toEqual({ name: 'ラーメン', unit: '杯', count: 1, drink: false }) // 600 ÷ 500 = 1.2
      })

      it('自由入力の品は換算に使わない（なければラーメン）', () => {
        const s = status({ wants: [withItems('2026-11-02', [item('sweets', '手作りクッキー', 1000)])] })
        expect(pickCheatEquivalent(s)?.name).toBe('ラーメン')
      })

      it('四捨五入（0.5は切り上げ）。0になるときは約1', () => {
        expect(pickCheatEquivalent(status({ wants: [extra('2026-11-02', 750)] }))?.count).toBe(2) // 750 ÷ 500 = 1.5
        expect(pickCheatEquivalent(status({ wants: [extra('2026-11-02', 100)] }))?.count).toBe(1)
      })

      it('チートが0なら行なし', () => {
        const s = status({ mealLogs: lights('2026-11-03', 2) })
        expect(pickCheatEquivalent(s)).toBeNull()
        expect(describeCheatHeadline(pickCheatEquivalent(s), -0.4)).toBeNull()
      })
    })

    describe('体重の部分', () => {
      const eq = { name: 'ラーメン', unit: '杯', count: 3, drink: false }
      it('減っていれば「、月初めから0.4kg減」', () => {
        expect(describeCheatHeadline(eq, -0.4)).toBe('ラーメン約3杯ぶん食べて、月初めから0.4kg減')
      })
      it('変わらずなら「、体重はそのまま」', () => {
        expect(describeCheatHeadline(eq, 0.04)).toBe('ラーメン約3杯ぶん食べて、体重はそのまま')
      })
      it('増えているときは体重の部分を出さない', () => {
        expect(describeCheatHeadline(eq, 0.2)).toBe('ラーメン約3杯ぶん食べました')
      })
      it('計算できないときは体重の部分を出さない', () => {
        expect(describeCheatHeadline(eq, null)).toBe('ラーメン約3杯ぶん食べました')
      })
    })

    describe('棒', () => {
      it('足りない部分：どんなに小さくても8%以上', () => {
        expect(calcCheatCardBar(5670, 5535)).toEqual({ kind: 'short', filled: 0.92, short: 0.08, over: 0, markerAt: null })
        const big = calcCheatCardBar(1000, 400)!
        expect(big.short).toBeCloseTo(0.6)
        expect(big.filled).toBeCloseTo(0.4)
        expect(describeShortLabel(135)).toBe('あと135kcal')
      })

      it('超えた部分：チートの位置に縦線、その先が超えた部分', () => {
        const bar = calcCheatCardBar(4500, 6000)!
        expect(bar.kind).toBe('over')
        expect(bar.markerAt).toBeCloseTo(0.75)
        expect(bar.filled).toBeCloseTo(0.75)
        expect(bar.over).toBeCloseTo(0.25)
      })

      it('ちょうど同じ：右端に縦線', () => {
        expect(calcCheatCardBar(300, 300)).toEqual({ kind: 'exact', filled: 1, short: 0, over: 0, markerAt: 1 })
      })

      it('貯めた分0：全部が足りない部分', () => {
        expect(calcCheatCardBar(300, 0)).toEqual({ kind: 'short', filled: 0, short: 1, over: 0, markerAt: null })
      })

      it('チート0で貯めた分だけ：全部が超えた部分で、縦線なし。両方0なら棒なし', () => {
        expect(calcCheatCardBar(0, 300)).toEqual({ kind: 'over', filled: 0, short: 0, over: 1, markerAt: null })
        expect(calcCheatCardBar(0, 0)).toBeNull()
      })

      it('貯めた分の回数：メシためとうごため', () => {
        const s = status({
          mealLogs: lights('2026-11-03', 5),
          exerciseLogs: [{ log_date: '2026-11-04', points: 100 }, { log_date: '2026-11-05', points: 50 }],
        })
        expect(s.earned.tamemeshiCount).toBe(5)
        expect(s.earned.exerciseCount).toBe(2)
      })
    })

    describe('いちばん手軽に届く方法', () => {
      it('300kcal以下はウォーキングの分数を10分単位で切り上げ', () => {
        expect(pickEasiestWay(135)).toEqual({ type: 'walking', minutes: 30 }) // 27分 → 30分
        expect(pickEasiestWay(150)).toEqual({ type: 'walking', minutes: 30 })
        expect(pickEasiestWay(151)).toEqual({ type: 'walking', minutes: 40 })
        expect(pickEasiestWay(300)).toEqual({ type: 'walking', minutes: 60 })
        expect(describeEasiestWay({ type: 'walking', minutes: 30 })).toBe('🚶 30分歩けば、なかったことに')
      })

      it('300kcalより多いとき・まだの分0のときは出さない', () => {
        expect(pickEasiestWay(301)).toBeNull()
        expect(pickEasiestWay(0)).toBeNull()
      })
    })

    describe('ヒントのシートの歩く1行（18-追記 v2.8.1）', () => {
      it('300kcal以下：歩く分数と［記録する］', () => {
        expect(describeEasyWalkLine(135)).toEqual({ text: '🚶 30分歩けば、なかったことに', walkMinutes: 30 })
        expect(describeEasyWalkLine(300)).toEqual({ text: '🚶 60分歩けば、なかったことに', walkMinutes: 60 })
      })

      it('300kcalより多い：出さない', () => {
        expect(describeEasyWalkLine(301)).toBeNull()
      })

      it('まだの分0：出さない', () => {
        expect(describeEasyWalkLine(0)).toBeNull()
      })

      describe('チートの kcal の横の ✓（16-追記 v2.6.5）', () => {
        it('貯めた分がチートより多い：出す。棒は縦線とその先の淡い部分のまま', () => {
          const s = status({ wants: [extra('2026-11-02', 200)], mealLogs: lights('2026-11-03', 3) })
          expect(s.spareKcal).toBe(250)
          expect(isCheatCovered(s)).toBe(true)
          expect(describeEasyWalkLine(s.pendingKcal)).toBeNull()
          expect(calcCheatCardBar(s.eatenKcal, s.savedKcal)!.kind).toBe('over')
        })

        it('ちょうど同じ：出す', () => {
          const s = status({ wants: [extra('2026-11-02', 300)], mealLogs: lights('2026-11-03', 2) })
          expect(s.eatenKcal).toBe(300)
          expect(s.savedKcal).toBe(300)
          expect(isCheatCovered(s)).toBe(true)
          expect(calcCheatCardBar(s.eatenKcal, s.savedKcal)!.kind).toBe('exact')
        })

        it('貯めた分がチートより少ない：出さない', () => {
          const s = status({ wants: [extra('2026-11-02', 400)], mealLogs: lights('2026-11-03', 1) })
          expect(s.pendingKcal).toBe(250)
          expect(isCheatCovered(s)).toBe(false)
        })

        it('チート0：貯めた分があっても出さない。歩く1行もなし', () => {
          const s = status({ mealLogs: lights('2026-11-03', 2) })
          expect(s.eatenKcal).toBe(0)
          expect(isCheatCovered(s)).toBe(false)
          expect(describeEasyWalkLine(s.pendingKcal)).toBeNull()
          expect(isCheatCovered(status({}))).toBe(false)
        })
      })
    })

    describe('ヒント', () => {
      it('メシため・ウォーキング・ランニング・歩数の数（切り上げ）', () => {
        expect(buildCheatHints(1200)).toEqual({
          pendingKcal: 1200,
          tamemeshiCount: 8,
          walkingMinutes: 240,
          walking30Count: 8,
          runningMinutes: 120,
          steps: 35000, // 34,286歩 → 1万歩以上は千歩単位で切り上げ
        })
        const small = buildCheatHints(290)!
        expect(small.tamemeshiCount).toBe(2)
        expect(small.walkingMinutes).toBe(58)
        expect(small.runningMinutes).toBe(29)
        expect(small.steps).toBe(8300) // 8,286歩 → 100歩単位で切り上げ
      })

      it('時間と歩数のまとめ方', () => {
        expect(formatDurationMinutes(45)).toBe('45分')
        expect(formatDurationMinutes(60)).toBe('1時間')
        expect(formatDurationMinutes(90)).toBe('1時間30分')
        expect(formatDurationMinutes(240)).toBe('4時間')
        expect(formatSteps(8300)).toBe('8,300歩')
        expect(formatSteps(35000)).toBe('3万5千歩')
        expect(formatSteps(20000)).toBe('2万歩')
      })

      it('まだの分0なら出さない', () => {
        expect(buildCheatHints(0)).toBeNull()
      })
    })

    it('「今日うごく？」の上の記録したもの', () => {
      const ex = (exercise_type: ExerciseLogRow['exercise_type'], minutes: number | null, steps: number | null, created_at: string) => ({
        exercise_type, minutes, steps, created_at,
      })
      expect(describeDayExercises([])).toBeNull()
      expect(
        describeDayExercises([ex('steps', null, 8000, '2026-11-02T10:00:00Z'), ex('walking', 30, null, '2026-11-02T08:00:00Z')])
      ).toBe('🚶30分・👣8,000歩')
    })
  })

  describe('順調・カードの状態', () => {
    it('食べた分0のときは順調にしない。まだの分0で順調', () => {
      expect(status({ mealLogs: lights('2026-11-01', 3) }).onTrack).toBe(false)
      expect(status({ wants: [extra('2026-11-02', 300)], mealLogs: lights('2026-11-03', 2) }).onTrack).toBe(true)
      expect(status({ wants: [extra('2026-11-02', 300)], mealLogs: lights('2026-11-03', 1) }).onTrack).toBe(false)
    })

    it('A：まだの分がある / B：ぜんぶ済みで余りがある / C：食べた分も余りもない', () => {
      expect(status({}).stage).toBe('empty')
      expect(status({ wants: [extra('2026-11-02', 300)] }).stage).toBe('pending')
      expect(status({ wants: [extra('2026-11-02', 300)], mealLogs: lights('2026-11-03', 3) }).stage).toBe('spare')
      expect(status({ mealLogs: lights('2026-11-03', 1) }).stage).toBe('spare') // 食べた分なし・余りあり
      expect(status({ wants: [extra('2026-11-02', 300)], mealLogs: lights('2026-11-03', 2) }).stage).toBe('empty') // ちょうど
    })
  })

  it('新たになかったことになったチート（最後の1件）', () => {
    const wants = [extra('2026-11-02', 150, 'ケーキ'), extra('2026-11-03', 150, 'ポテト')]
    const before = status({ wants, mealLogs: lights('2026-11-04', 1) })
    const after = status({ wants, mealLogs: lights('2026-11-04', 2) })
    expect(getCheatName(detectNewlyCleared(before, after)!)).toBe('ポテト')
    expect(detectNewlyCleared(after, after)).toBeNull()
  })

  it('品の絵文字（同じ絵文字は1つ）', () => {
    expect(
      getCheatItemEmojis([
        want({ items: [{ genre: 'ramen', name: '家系', kcal: 900, qty: 1 }, { genre: 'alcohol', name: 'ビール', kcal: 140, qty: 2 }] }),
        want({ items: [{ genre: 'alcohol', name: 'ハイボール', kcal: 70, qty: 1 }] }),
      ])
    ).toBe('🍜🍺')
  })

  it('貯めた分：メシため×150 ＋ うごため。いつもの・🔥チートは0、他の月の分は入らない', () => {
    const input = {
      year: 2026, month: 11, today: '2026-11-10',
      mealLogs: [
        log('2026-11-02', 'lunch', 'light'),
        log('2026-11-03', 'morning', 'light'),
        log('2026-11-04', 'morning', 'normal'),
        log('2026-11-06', 'dinner', 'hearty'),
        log('2026-10-31', 'dinner', 'light'),
      ],
      exerciseLogs: [{ log_date: '2026-11-07', points: 150 }, { log_date: '2026-10-30', points: 999 }],
    }
    expect(calcMonthEarnedBreakdown(input)).toEqual({ tamemeshiCount: 2, tamemeshiPt: 300, exerciseCount: 1, exercisePt: 150, totalPt: 450 })
  })

  it('食事のチートのある食事だけが対象。追加チート・頻度ベースは対象にしない', () => {
    const keys = getReplacedMealKeys([
      mealCheat('2026-11-03', 'lunch', 900),
      extra('2026-11-03', 280),
      want({ times_per_week: 1, cheat_type: 'replace', replace_slot: 'dinner' }),
    ])
    expect([...keys]).toEqual(['2026-11-03:lunch'])
    const hearty = expandHeartyCheats(
      [log('2026-11-03', 'lunch', 'hearty'), log('2026-11-03', 'dinner', 'hearty'), log('2026-11-01', 'morning', 'hearty')],
      '2026-11-01',
      '2026-11-30',
      keys
    )
    expect(hearty.map((h) => `${h.date}:${h.slot}`)).toEqual(['2026-11-01:morning', '2026-11-03:dinner'])
  })

  describe('うごための4つのボタンと時間（18-追記 v2.8.1）', () => {
    const all30 = { walking: 30, running: 30, weights: 30, sports: 30 }

    it('正しい値はそのまま', () => {
      expect(normalizeExercisePresets({ walking: 45, running: 15, weights: 120, sports: 60 })).toEqual({
        walking: 45,
        running: 15,
        weights: 120,
        sports: 60,
      })
    })

    it('種類が足りない：その種類だけ30分', () => {
      expect(normalizeExercisePresets({ walking: 45 })).toEqual({ ...all30, walking: 45 })
    })

    it('null・文字列・配列：すべて30分', () => {
      expect(normalizeExercisePresets(null)).toEqual(all30)
      expect(normalizeExercisePresets(undefined)).toEqual(all30)
      expect(normalizeExercisePresets('walking')).toEqual(all30)
      expect(normalizeExercisePresets([45, 30])).toEqual(all30)
      expect(normalizeExercisePresets({ walking: '45' })).toEqual(all30)
    })

    it('範囲の外（0・135）：その種類だけ30分', () => {
      expect(normalizeExercisePresets({ walking: 0, running: 135, weights: 15, sports: 120 })).toEqual({
        walking: 30,
        running: 30,
        weights: 15,
        sports: 120,
      })
    })

    it('15分刻みでない（20）：その種類だけ30分', () => {
      expect(normalizeExercisePresets({ walking: 20, running: 22.5, weights: 45, sports: 60 })).toEqual({
        walking: 30,
        running: 30,
        weights: 45,
        sports: 60,
      })
    })

    it('知らない種類は捨てる', () => {
      expect(normalizeExercisePresets({ walking: 45, cycling: 60, steps: 8000 })).toEqual({ ...all30, walking: 45 })
    })

    it('ボタンは ウォーキング・ランニング・筋トレ・スポーツ の順で、設定した分数', () => {
      expect(buildQuickExercises({ walking: 45, running: 30, weights: 15, sports: 60 })).toEqual([
        { type: 'walking', minutes: 45 },
        { type: 'running', minutes: 30 },
        { type: 'weights', minutes: 15 },
        { type: 'sports', minutes: 60 },
      ])
    })

    it('選べる時間：15分から120分まで15分刻みの8個', () => {
      expect(listExercisePresetOptions()).toEqual([15, 30, 45, 60, 75, 90, 105, 120])
    })
  })


})

describe('戻り予報（17章）', () => {
  let seq = 0
  const want = (over: Partial<MonthlyWantRow>): MonthlyWantRow => ({
    id: `r${seq++}`,
    user_id: 'u',
    kind: 'other',
    scheduled_date: null,
    times_per_week: null,
    label: null,
    is_active: true,
    created_at: `2026-11-01T00:00:${String(seq).padStart(2, '0')}Z`,
    cheat_type: 'addon',
    replace_slot: null,
    items: null,
    total_kcal: 500,
    ...over,
  })
  const item = (name: string, qty = 1) => {
    const c = CHEAT_ITEMS.find((i) => i.name === name)!
    return { genre: c.genre as string, name: c.name, kcal: c.kcal, qty }
  }
  const custom = (name: string) => ({ genre: 'ramen' as const, name, kcal: 600, qty: 1 })
  const extra = (date: string, items: ReturnType<typeof item>[]) => want({ scheduled_date: date, items })
  const mealCheat = (date: string, slot: 'morning' | 'lunch' | 'dinner', items: ReturnType<typeof item>[]) =>
    want({ scheduled_date: date, cheat_type: 'replace', replace_slot: slot, items })
  const hearty = (log_date: string, slot: 'morning' | 'lunch' | 'dinner' = 'dinner') => ({
    log_date,
    slot,
    choice: 'hearty' as const,
  })
  // from から1日ずつの体重（null の日は記録なし）
  const weights = (from: string, kgs: (number | null)[]) =>
    kgs.flatMap((kg, i) => (kg === null ? [] : [{ measured_at: addDaysToDateStr(from, i), weight_kg: kg }]))
  const today = '2026-11-23'
  // 11/13〜11/19 の7日間はずっと 70.0kg（基準 70.0）
  const base = weights('2026-11-13', [70, 70, 70, 70, 70, 70, 70])

  describe('むくみやすい日', () => {
    it('印つきの品（ラーメン）ならむくみやすい、印なし（ハイボール）だけならむくみにくい', () => {
      expect(isWaterHeavyRow(extra('2026-11-20', [item('醤油・塩')]))).toBe(true)
      expect(isWaterHeavyRow(extra('2026-11-20', [item('ハイボール1杯', 3)]))).toBe(false)
      expect(isWaterHeavyRow(extra('2026-11-20', [item('ハイボール1杯'), item('ビール500ml')]))).toBe(true)
    })

    it('自由入力の品は印つきとして扱う', () => {
      expect(isWaterHeavyRow(extra('2026-11-20', [custom('近所の油そば')]))).toBe(true)
    })

    it('品なしの🔥チートはむくみやすい日', () => {
      expect(listWaterHeavyDays({ wants: [], mealLogs: [hearty('2026-11-20')], until: today })).toEqual(['2026-11-20'])
    })

    it('品つきの🔥チートは品の印で決まる（その食事の hearty は品なしとして扱わない）', () => {
      const light = [mealCheat('2026-11-20', 'dinner', [item('ハイボール1杯')])]
      expect(listWaterHeavyDays({ wants: light, mealLogs: [hearty('2026-11-20')], until: today })).toEqual([])
      const heavy = [mealCheat('2026-11-20', 'dinner', [item('家系')])]
      expect(listWaterHeavyDays({ wants: heavy, mealLogs: [hearty('2026-11-20')], until: today })).toEqual(['2026-11-20'])
    })

    it('追加チートも数える', () => {
      expect(listWaterHeavyDays({ wants: [extra('2026-11-21', [item('ショートケーキ')])], mealLogs: [], until: today })).toEqual([
        '2026-11-21',
      ])
    })

    it('予定のチートは、その日が来るまで数えない', () => {
      const wants = [extra('2026-11-25', [item('醤油・塩')])]
      expect(listWaterHeavyDays({ wants, mealLogs: [], until: today })).toEqual([])
      expect(listWaterHeavyDays({ wants, mealLogs: [], until: '2026-11-25' })).toEqual(['2026-11-25'])
      expect(calcWaterRetention({ wants, mealLogs: [], weightLogs: base, date: today, today })).toBeNull()
    })

    it('取り消したチート（is_active = false）は数えない', () => {
      const wants = [{ ...extra('2026-11-20', [item('醤油・塩')]), is_active: false }]
      expect(listWaterHeavyDays({ wants, mealLogs: [], until: today })).toEqual([])
    })

    it('チャートの絵文字用に、むくみやすいチートに印をつける', () => {
      const events = buildCheatEvents({
        wants: [extra('2026-11-20', [item('醤油・塩')]), extra('2026-11-21', [item('ハイボール1杯')])],
        mealLogs: [hearty('2026-11-22')],
        slotTargets: [],
        from: '2026-11-01',
        today,
      })
      expect(events.map((e) => [e.date, e.waterHeavy])).toEqual([
        ['2026-11-20', true],
        ['2026-11-21', false],
        ['2026-11-22', true],
      ])
      expect(events[2].emoji).toBe('🔥')
    })
  })

  describe('まとまり・基準・戻りそうな日', () => {
    it('1日だけ：その日がまとまり。何日目は翌日から、戻りそうな日は3日後', () => {
      const r = calcWaterRetention({ wants: [extra('2026-11-20', [item('醤油・塩')])], mealLogs: [], weightLogs: base, date: '2026-11-22', today })!
      expect(r.firstDate).toBe('2026-11-20')
      expect(r.lastDate).toBe('2026-11-20')
      expect(r.days).toBe(1)
      expect(r.dayNumber).toBe(2)
      expect(r.returnDate).toBe('2026-11-23')
      expect(r.baselineKg).toBeCloseTo(70)
    })

    it('連続した2日：基準は最初の日の前日まで、何日目は最後の日から', () => {
      // 11/20 の記録（71.5）は最初の日の前日より後なので基準に入らない
      const logs = [...weights('2026-11-13', [70, 70, 70, 70, 70, 70]), { measured_at: '2026-11-19', weight_kg: 70.6 }]
      const wants = [extra('2026-11-19', [item('醤油・塩')]), extra('2026-11-20', [item('ビール500ml')])]
      const r = calcWaterRetention({ wants, mealLogs: [], weightLogs: logs, date: '2026-11-21', today })!
      expect(r.firstDate).toBe('2026-11-19')
      expect(r.lastDate).toBe('2026-11-20')
      expect(r.days).toBe(2)
      expect(r.dayNumber).toBe(1)
      expect(r.baselineKg).toBeCloseTo(70) // 11/12〜11/18 の記録（11/13〜11/18）
      expect(r.returnDate).toBe('2026-11-23')
    })

    it('1日あいたら別のまとまり（直近のほうを使う）', () => {
      const wants = [extra('2026-11-18', [item('醤油・塩')]), extra('2026-11-20', [item('醤油・塩')])]
      const r = calcWaterRetention({ wants, mealLogs: [], weightLogs: base, date: '2026-11-21', today })!
      expect(r.firstDate).toBe('2026-11-20')
      expect(r.days).toBe(1)
    })

    it('記録が3件未満なら基準なし', () => {
      const logs = weights('2026-11-17', [70, 70])
      const r = calcWaterRetention({ wants: [extra('2026-11-20', [item('醤油・塩')])], mealLogs: [], weightLogs: logs, date: '2026-11-21', today })!
      expect(r.baselineKg).toBeNull()
      expect(describeWaterReturnToast({ retention: r, weightKg: 71.5, onTrack: true, pendingKcal: 0, today })).toBeNull()
    })

    it('チート後の記録は最初の日の翌日以降（金・土のまとまりなら土曜の朝は使い、金曜の朝は使わない）', () => {
      // 11/20（金）・11/21（土）
      const wants = [extra('2026-11-20', [item('醤油・塩')]), extra('2026-11-21', [item('ビール500ml')])]
      const logs = [...base, { measured_at: '2026-11-20', weight_kg: 70.1 }, { measured_at: '2026-11-21', weight_kg: 71.2 }]
      const r = calcWaterRetention({ wants, mealLogs: [], weightLogs: logs, date: '2026-11-22', today })!
      expect(r.afterLogs.map((l) => l.measured_at)).toEqual(['2026-11-21'])
    })

    it('戻り期間の境目：3日目は期間内、4日目は期間外', () => {
      const wants = [extra('2026-11-20', [item('醤油・塩')])]
      const at = (date: string) => calcWaterRetention({ wants, mealLogs: [], weightLogs: base, date, today: date })!
      expect(at('2026-11-23').inReturnPeriod).toBe(true)
      expect(at('2026-11-24').inReturnPeriod).toBe(false)
      expect(at('2026-11-20').inReturnPeriod).toBe(false) // 0日目
    })

    it('日付の書き方：同じ月は「26日」、月をまたぐときは「12月2日」', () => {
      expect(formatDayInText('2026-11-26', today)).toBe('26日')
      expect(formatDayInText('2026-12-02', '2026-11-29')).toBe('12月2日')
      const r = calcWaterRetention({ wants: [extra('2026-11-29', [item('醤油・塩')])], mealLogs: [], weightLogs: [], date: '2026-11-30', today: '2026-11-30' })!
      expect(r.returnDate).toBe('2026-12-02')
      expect(describeWaterTodayLine('2026-11-29')).toBe('明日は1〜2kg増えるかもしれません。水分なので、12月2日ごろには戻りそうです。')
      expect(describeWaterTodayLine('2026-11-20')).toBe('明日は1〜2kg増えるかもしれません。水分なので、23日ごろには戻りそうです。')
    })
  })

  describe('体重を保存した直後のトースト', () => {
    const ramenDay = [extra('2026-11-20', [item('醤油・塩')])]
    const toast = (opts: {
      wants?: MonthlyWantRow[]
      logs: { measured_at: string; weight_kg: number }[]
      date: string
      kg: number
      onTrack?: boolean
      pendingKcal?: number
    }) => {
      const weightLogs = [...opts.logs.filter((l) => l.measured_at !== opts.date), { measured_at: opts.date, weight_kg: opts.kg }]
      const retention = calcWaterRetention({ wants: opts.wants ?? ramenDay, mealLogs: [], weightLogs, date: opts.date, today })
      return describeWaterReturnToast({
        retention,
        weightKg: opts.kg,
        onTrack: opts.onTrack ?? true,
        pendingKcal: opts.pendingKcal ?? 0,
        today,
      })
    }

    it('戻った：前回が基準＋0.3kg以上で、今回が基準＋0.2kg以下', () => {
      const logs = [...base, { measured_at: '2026-11-21', weight_kg: 71.4 }]
      expect(toast({ logs, date: '2026-11-22', kg: 70.2 })).toBe('もとに戻りました。メシためはちゃんと効いてます。')
      // 4〜5日目でも戻ったら出す
      expect(toast({ logs, date: '2026-11-25', kg: 70.1 })).toBe('もとに戻りました。メシためはちゃんと効いてます。')
    })

    it('増えている＋順調', () => {
      expect(toast({ logs: base, date: '2026-11-21', kg: 71.2 })).toBe(
        '増えたのは水分です。23日ごろには戻りそう。好きなものを食べながら、ちゃんと痩せてます。'
      )
    })

    it('増えている＋まとまりが2日以上で順調 → 続いている', () => {
      const wants = [extra('2026-11-19', [item('醤油・塩')]), extra('2026-11-20', [item('ビール500ml')])]
      const logs = weights('2026-11-12', [70, 70, 70, 70, 70, 70, 70])
      expect(toast({ wants, logs, date: '2026-11-21', kg: 71.0 })).toBe('水分が続いているだけです。23日ごろには戻りそうです。')
    })

    it('増えている＋順調でない → まだの分のkcal', () => {
      expect(toast({ logs: base, date: '2026-11-21', kg: 71.2, onTrack: false, pendingKcal: 1350 })).toBe(
        '増えたのは水分です。23日ごろには戻りそう。あと1,350kcalで、なかったことにできます。'
      )
    })

    it('4〜5日目で戻っていないときは出さない', () => {
      const logs = [...base, { measured_at: '2026-11-21', weight_kg: 71.4 }]
      expect(toast({ logs, date: '2026-11-24', kg: 71.0 })).toBeNull()
      expect(toast({ logs, date: '2026-11-25', kg: 71.0 })).toBeNull()
    })

    it('0日目（チートの日）と6日目は出さない', () => {
      const logs = [...base, { measured_at: '2026-11-21', weight_kg: 71.4 }]
      expect(toast({ logs, date: '2026-11-20', kg: 71.0 })).toBeNull()
      expect(toast({ logs, date: '2026-11-26', kg: 70.0 })).toBeNull()
    })

    it('まとまりより前の記録は「前回の記録」に使わない', () => {
      // 11/19 は 71.0 と高いが、まとまり（11/20）より前なので前回の記録にならない
      const logs = [...weights('2026-11-12', [70, 70, 70, 70, 70, 70]), { measured_at: '2026-11-19', weight_kg: 71.0 }]
      expect(toast({ logs, date: '2026-11-21', kg: 70.1 })).toBeNull()
    })

    it('まとまりの最初の日の朝の記録は「前回の記録」に使わない', () => {
      // 11/20 の朝は食べる前。高くても前回の記録にしない
      const logs = [...base, { measured_at: '2026-11-20', weight_kg: 71.0 }]
      expect(toast({ logs, date: '2026-11-21', kg: 70.1 })).toBeNull()
    })

    it('基準との差が0.3kgに届かなければ出さない', () => {
      expect(toast({ logs: base, date: '2026-11-21', kg: 70.2 })).toBeNull()
    })
  })

  describe('体重タブの行', () => {
    it('品が1つならその名前（辞書の名前から（…）を外す）', () => {
      const wants = [mealCheat('2026-11-20', 'dinner', [item('醤油・塩')])]
      expect(getWaterCheatName({ wants, mealLogs: [hearty('2026-11-20')], date: '2026-11-20' })).toBe('ラーメン')
      expect(getWaterCheatName({ wants: [extra('2026-11-20', [custom('油そば')])], mealLogs: [], date: '2026-11-20' })).toBe('油そば')
    })

    it('品が2つ以上なら「チート」。むくみにくい品は数えない', () => {
      const two = [extra('2026-11-20', [item('醤油・塩'), item('ビール500ml')])]
      expect(getWaterCheatName({ wants: two, mealLogs: [], date: '2026-11-20' })).toBe('チート')
      const withHighball = [extra('2026-11-20', [item('醤油・塩'), item('ハイボール1杯')])]
      expect(getWaterCheatName({ wants: withHighball, mealLogs: [], date: '2026-11-20' })).toBe('ラーメン')
    })

    it('品なしの🔥チートだけなら「チート」', () => {
      expect(getWaterCheatName({ wants: [], mealLogs: [hearty('2026-11-20')], date: '2026-11-20' })).toBe('チート')
    })

    it('戻り期間中で、最新のチート後の記録が基準＋0.3kg以上なら出す', () => {
      const wants = [extra('2026-11-20', [item('醤油・塩')])]
      const line = (logs: { measured_at: string; weight_kg: number }[], date: string) =>
        describeWaterReturnLine({
          retention: calcWaterRetention({ wants, mealLogs: [], weightLogs: logs, date, today: date }),
          wants,
          mealLogs: [],
          today: date,
        })
      const up = [...base, { measured_at: '2026-11-22', weight_kg: 71.1 }]
      expect(line(up, '2026-11-22')).toBe('ラーメンから2日目。23日ごろには戻りそうです。')
      expect(line(up, '2026-11-24')).toBeNull() // 戻り期間を過ぎた
      expect(line([...base, { measured_at: '2026-11-22', weight_kg: 70.1 }], '2026-11-22')).toBeNull()
      expect(line(base, '2026-11-21')).toBeNull() // チート後の記録がない
    })
  })
})

describe('フレンドと一緒に食べる約束（18章）', () => {
  let seq = 0
  const want = (over: Partial<MonthlyWantRow>): MonthlyWantRow => ({
    id: `f${seq++}`,
    user_id: 'u',
    kind: 'other',
    scheduled_date: null,
    times_per_week: null,
    label: null,
    is_active: true,
    created_at: `2026-11-01T00:00:${String(seq).padStart(2, '0')}Z`,
    cheat_type: 'addon',
    replace_slot: null,
    items: null,
    total_kcal: 300,
    ...over,
  })
  const item = (name: string, qty = 1) => {
    const c = CHEAT_ITEMS.find((i) => i.name === name)!
    return { genre: c.genre as string, name: c.name, kcal: c.kcal, qty }
  }
  // 追加チート（コスト = 合計）
  const extra = (date: string, items: ReturnType<typeof item>[], total?: number) =>
    want({ scheduled_date: date, items, total_kcal: total ?? items.reduce((s, i) => s + i.kcal * i.qty, 0) })
  const hearty = (log_date: string, slot: 'morning' | 'lunch' | 'dinner' = 'dinner') => ({ log_date, slot, choice: 'hearty' as const })
  const light = (log_date: string, slot: 'morning' | 'lunch' | 'dinner' = 'morning') => ({ log_date, slot, choice: 'light' as const })
  const weights = (from: string, kgs: (number | null)[]) =>
    kgs.flatMap((kg, i) => (kg === null ? [] : [{ measured_at: addDaysToDateStr(from, i), weight_kg: kg }]))
  const flat = (from: string, days: number, kg: number) => weights(from, Array(days).fill(kg))

  describe('近づき具合', () => {
    it('通常：（始めた − いま）÷（始めた − 目標）', () => {
      expect(calcApproachPct(80, 75.5, 70)).toBe(45)
      expect(calcApproachPct(80, 75.46, 70)).toBe(45) // 四捨五入
    })
    it('0未満は0、100超は100', () => {
      expect(calcApproachPct(80, 81, 70)).toBe(0)
      expect(calcApproachPct(80, 68, 70)).toBe(100)
    })
    it('目標体重なし、または始めた ≦ 目標なら null', () => {
      expect(calcApproachPct(80, 75, null)).toBeNull()
      expect(calcApproachPct(70, 69, 70)).toBeNull()
    })
    it('始めた体重は最初の記録、いまはならした体重（7日間に記録がなければ最後の記録の日の平均）', () => {
      const logs = [{ measured_at: '2026-11-01', weight_kg: 80 }, ...flat('2026-11-10', 3, 75)]
      expect(calcApproachOn(logs, 70, '2026-11-12')).toBe(50)
      expect(calcApproachOn(logs, 70, '2026-11-30')).toBe(50) // 11/24〜11/30 に記録なし → 11/12 の平均
      expect(calcApproachOn(logs, 70, '2026-10-31')).toBeNull()
    })
  })

  describe('むくみ中・寄り道中', () => {
    const today = '2026-11-23'
    // 11/1 80kg、11/2〜11/19 は 76kg（近づき具合 40%）
    const before = [{ measured_at: '2026-11-01', weight_kg: 80 }, ...flat('2026-11-02', 18, 76)]
    const ramen = [extra('2026-11-20', [item('醤油・塩')])]

    it('戻り期間中で増えているときは、まとまりの最初の日の前日の位置で止めて、むくみ中を出す', () => {
      const logs = [...before, { measured_at: '2026-11-21', weight_kg: 78 }, { measured_at: '2026-11-22', weight_kg: 78 }]
      const r = calcCourseStatus({ logs, targetKg: 70, wants: ramen, mealLogs: [], today: '2026-11-22' })
      expect(r.approachPct).toBe(40) // 11/19 の7日平均 76kg →（80 − 76）÷（80 − 70）。今の平均で計算すると下がる
      expect(calcApproachOn(logs, 70, '2026-11-22')).toBeLessThan(40)
      expect(r.waterEmoji).toBe('🍜')
      expect(r.waterReturnDate).toBe('2026-11-23')
      expect(r.detour).toBe(false) // むくみ中は寄り道中を出さない
      expect(describeWaterBadge('🍜', '2026-11-23', '2026-11-22')).toBe('🍜むくみ中・23日ごろ戻りそう')
    })

    it('戻り期間を過ぎたら通常の位置', () => {
      const logs = [...before, { measured_at: '2026-11-24', weight_kg: 78 }]
      const r = calcCourseStatus({ logs, targetKg: 70, wants: ramen, mealLogs: [], today: '2026-11-24' })
      expect(r.waterEmoji).toBeNull()
      expect(r.approachPct).toBe(calcApproachOn(logs, 70, '2026-11-24'))
    })

    it('品が2つ以上か品なしの🔥チートなら、むくみ中の絵文字は🔥', () => {
      const logs = [...before, { measured_at: '2026-11-21', weight_kg: 78 }]
      const two = [extra('2026-11-20', [item('醤油・塩'), item('ビール500ml')])]
      expect(calcCourseStatus({ logs, targetKg: 70, wants: two, mealLogs: [], today: '2026-11-21' }).waterEmoji).toBe('🔥')
      expect(calcCourseStatus({ logs, targetKg: 70, wants: [], mealLogs: [hearty('2026-11-20')], today: '2026-11-21' }).waterEmoji).toBe('🔥')
    })

    it('寄り道中：むくみ中でなく、7日前の近づき具合より下がっている', () => {
      // 11/1 80kg、11/8〜11/16 は 75kg、11/17〜11/23 は 76kg
      const logs = [{ measured_at: '2026-11-01', weight_kg: 80 }, ...flat('2026-11-08', 9, 75), ...flat('2026-11-17', 7, 76)]
      expect(calcCourseStatus({ logs, targetKg: 70, wants: [], mealLogs: [], today }).detour).toBe(true)
      const steady = [{ measured_at: '2026-11-01', weight_kg: 80 }, ...flat('2026-11-08', 16, 75)]
      expect(calcCourseStatus({ logs: steady, targetKg: 70, wants: [], mealLogs: [], today }).detour).toBe(false)
    })
  })

  describe('足あと', () => {
    const logs = [{ measured_at: '2026-09-01', weight_kg: 80 }, ...flat('2026-09-02', 90, 75)] // 9/2〜11/30 は 75kg（50%）
    const base = { mealLogs: [] as { log_date: string; slot: 'morning' | 'lunch' | 'dinner'; choice: 'light' | 'normal' | 'hearty' }[], exerciseLogs: [] as { log_date: string; points: number }[], slotTargets: [] }

    it('3つの見え方：なかったことにした → cleared、今月のまだ → pending、持ち越した月も届かず → gone', () => {
      const wants = [
        extra('2026-09-10', [item('ビール500ml')], 200), // 9月：メシため2回（300）で届く → cleared
        extra('2026-09-20', [item('ビール500ml')], 200), // 9月：届かない → 10月に持ち越し → 10月も届かない → gone
        extra('2026-11-10', [item('醤油・塩')], 500), // 今月：届かない → pending
      ]
      const mealLogs = [light('2026-09-05'), light('2026-09-06')]
      const looks = listCheatLooks({ ...base, wants, mealLogs, today: '2026-11-23', from: '2026-09-01' })
      expect(looks.map((l) => [l.cheat.date, l.look])).toEqual([
        ['2026-09-10', 'cleared'],
        ['2026-09-20', 'gone'],
        ['2026-11-10', 'pending'],
      ])
    })

    it('先月からの持ち越しは、今月なかったことになれば cleared、まだなら pending', () => {
      const wants = [extra('2026-10-20', [item('ビール500ml')], 200)]
      const pending = listCheatLooks({ ...base, wants, today: '2026-11-23', from: '2026-09-01' })
      expect(pending[0].look).toBe('pending')
      const cleared = listCheatLooks({ ...base, wants, mealLogs: [light('2026-11-02'), light('2026-11-03')], today: '2026-11-23', from: '2026-09-01' })
      expect(cleared[0].look).toBe('cleared')
    })

    it('持ち越しは1か月まで（2か月後に貯めても、持ち越しの分には当たらない）', () => {
      const wants = [extra('2026-09-20', [item('ビール500ml')], 200)]
      const looks = listCheatLooks({ ...base, wants, mealLogs: [light('2026-11-02'), light('2026-11-03')], today: '2026-11-23', from: '2026-09-01' })
      expect(looks[0].look).toBe('gone')
    })

    it('同じ位置・絵文字・見え方はまとめ、新しいものから30個まで', () => {
      const wants = Array.from({ length: 35 }, (_, i) => extra(addDaysToDateStr('2026-11-01', i % 20), [item('ビール500ml')], 200))
      const looks = listCheatLooks({ ...base, wants, today: '2026-11-23', from: '2026-09-01' })
      const fps = buildFootprints(looks, logs, 70)
      expect(fps).toEqual([{ pct: 50, emoji: '🍺', count: 30, look: 'pending' }])
    })

    it('品なしの🔥チートは🔥', () => {
      const looks = listCheatLooks({ ...base, wants: [], mealLogs: [hearty('2026-11-05')], today: '2026-11-23', from: '2026-09-01' })
      expect(buildFootprints(looks, logs, 70)[0].emoji).toBe('🔥')
    })
  })

  describe('チートの数の集計', () => {
    const progress = (wants: MonthlyWantRow[], mealLogs: ReturnType<typeof hearty>[], hide = false) =>
      buildFriendProgress({
        wants,
        mealLogs,
        exerciseLogs: [],
        slotTargets: [],
        today: '2026-11-23',
        logs: [{ measured_at: '2026-11-01', weight_kg: 80 }, ...flat('2026-11-17', 7, 75.5)],
        targetKg: 70,
        hide,
      })

    it('数量で数え、品なしの🔥は回数、多い順に3種類、予定は数えない', () => {
      const wants = [
        extra('2026-11-05', [item('ビール500ml', 4), item('醤油・塩')]),
        extra('2026-11-10', [item('ビール350ml', 8)]),
        extra('2026-11-12', [item('ショートケーキ', 2)]),
        extra('2026-11-14', [item('醤油・塩'), item('家系')]),
        extra('2026-11-28', [item('ビール500ml', 10)]), // 予定
      ]
      const r = progress(wants, [hearty('2026-11-06')])
      expect(r.cheatCounts).toEqual([
        { emoji: '🍺', count: 12 },
        { emoji: '🍜', count: 3 },
        { emoji: '🍰', count: 2 },
      ])
      expect(describeCourseLine(r.cheatCounts.slice(0, 2), r.approachPct!)).toBe('🍺×12 🍜×3 食べて、目標体重まで45%')
      expect(countCheatEmojis([])).toEqual([])
    })

    it('始めた日より前のチートは数えない', () => {
      const r = progress([extra('2026-10-30', [item('ビール500ml')])], [])
      expect(r.cheatCounts).toEqual([])
    })

    it('隠す設定：足あと・集計・むくみ中の絵文字が🍽に置き換わる', () => {
      const wants = [extra('2026-11-05', [item('ビール500ml', 4)]), extra('2026-11-06', [item('醤油・塩')])]
      const r = progress(wants, [hearty('2026-11-07')], true)
      expect(r.cheatCounts).toEqual([{ emoji: '🍽', count: 6 }])
      expect(r.footprints.every((f) => f.emoji === '🍽')).toBe(true)
      expect(r.footprints.reduce((s, f) => s + f.count, 0)).toBe(3)
      const hidden = hideCheatContents({
        approachPct: 40,
        detour: false,
        waterEmoji: '🍜',
        waterReturnDate: '2026-11-26',
        footprints: [
          { pct: 40, emoji: '🍜', count: 1, look: 'pending' },
          { pct: 40, emoji: '🍺', count: 2, look: 'pending' },
          { pct: 30, emoji: '🍺', count: 1, look: 'cleared' },
        ],
        cheatCounts: [{ emoji: '🍺', count: 3 }, { emoji: '🍜', count: 1 }],
      })
      expect(hidden.waterEmoji).toBe('🍽')
      expect(hidden.footprints).toEqual([
        { pct: 40, emoji: '🍽', count: 3, look: 'pending' },
        { pct: 30, emoji: '🍽', count: 1, look: 'cleared' },
      ])
      expect(hidden.cheatCounts).toEqual([{ emoji: '🍽', count: 4 }])
    })

    it('目標体重がなければコースに置かない（足あともなし）', () => {
      const r = buildFriendProgress({
        wants: [extra('2026-11-05', [item('ビール500ml')])],
        mealLogs: [],
        exerciseLogs: [],
        slotTargets: [],
        today: '2026-11-23',
        logs: [{ measured_at: '2026-11-01', weight_kg: 80 }],
        targetKg: null,
        hide: false,
      })
      expect(r.approachPct).toBeNull()
      expect(r.footprints).toEqual([])
      expect(r.cheatCounts).toEqual([{ emoji: '🍺', count: 1 }])
    })
  })

  describe('約束の準備の具合', () => {
    const today = '2026-11-10'
    const status = (wants: MonthlyWantRow[], mealLogs: ReturnType<typeof light>[]) =>
      calcMonthCheatStatus({ year: 2026, month: 11, today, wants, mealLogs, exerciseLogs: [], slotTargets: [] })

    it('予定の準備と同じ計算：余りを日付順に当て、その約束に当たった割合', () => {
      const first = extra('2026-11-15', [item('ビール500ml')], 200)
      const promise = extra('2026-11-20', [item('醤油・塩')], 400)
      const s = status([first, promise], [light('2026-11-01'), light('2026-11-02'), light('2026-11-03')]) // 450 貯めた
      expect(calcPromiseReadiness(s, first.id, '2026-11-15', today)).toBe(100)
      expect(calcPromiseReadiness(s, promise.id, '2026-11-20', today)).toBe(62) // (450 − 200) ÷ 400
      expect(s.planned.find((p) => p.cheat.key === promise.id)!.shortKcal).toBe(150)
    })

    it('約束の当日は食べた分の並びで出す', () => {
      const promise = extra('2026-11-10', [item('醤油・塩')], 300)
      const s = status([promise], [light('2026-11-01')])
      expect(calcPromiseReadiness(s, promise.id, '2026-11-10', today)).toBe(50)
    })

    it('約束の月がまだなら null、チートが見つからなければ null', () => {
      const s = status([], [])
      expect(calcPromiseReadiness(s, 'x', '2026-12-05', today)).toBeNull()
      expect(isPromiseMonthAhead('2026-12-05', today)).toBe(true)
      expect(describePromiseNotStarted('2026-12-05')).toBe('12月に入ったら貯めはじめ')
      expect(calcPromiseReadiness(s, 'x', '2026-11-20', today)).toBeNull()
    })

    it('全員100%なら「みんな準備OK」', () => {
      expect(isPromiseAllReady([100, 100])).toBe(true)
      expect(isPromiseAllReady([100, 80])).toBe(false)
      expect(isPromiseAllReady([100, null])).toBe(false)
      expect(isPromiseAllReady([])).toBe(false)
    })
  })

  describe('約束の日付と一覧', () => {
    it('明日から60日以内だけ', () => {
      const today = '2026-11-23'
      expect(isValidPromiseDate('2026-11-23', today)).toBe(false)
      expect(isValidPromiseDate('2026-11-24', today)).toBe(true)
      expect(isValidPromiseDate('2027-01-22', today)).toBe(true)
      expect(isValidPromiseDate('2027-01-23', today)).toBe(false)
      expect(getPromiseDateRange(today)).toEqual({ min: '2026-11-24', max: '2027-01-22' })
    })

    it('約束の行：「🥩 20日の焼肉まで、あと27日」／当日は「今日は焼肉の日」', () => {
      const p = { promise_date: '2026-12-20', label: '焼肉', items: [item('焼肉（ふつう）')] }
      expect(describePromiseLine(p, '2026-11-23')).toBe('🥩 12月20日の焼肉まで、あと27日')
      expect(describePromiseLine({ ...p, promise_date: '2026-11-30' }, '2026-11-23')).toBe('🥩 30日の焼肉まで、あと7日')
      expect(describePromiseLine({ ...p, promise_date: '2026-11-23' }, '2026-11-23')).toBe('🥩 今日は焼肉の日')
    })

    it('約束の日を過ぎたらこれまでへ、30日たったら隠す', () => {
      const ps = [
        { id: 'a', promise_date: '2026-11-30', status: 'active' },
        { id: 'b', promise_date: '2026-11-20', status: 'active' },
        { id: 'c', promise_date: '2026-10-20', status: 'active' },
        { id: 'd', promise_date: '2026-12-05', status: 'canceled' },
      ]
      const r = splitPromises(ps, '2026-11-23')
      expect(r.upcoming.map((p) => p.id)).toEqual(['a'])
      expect(r.past.map((p) => p.id)).toEqual(['d', 'b'])
    })
  })
})

describe('今日の分（v2.8.2）', () => {
  // 2026-12 は31日。朝500・昼700・夜800
  const slotTargets = [
    { slot: 'morning' as const, kcal: 500 },
    { slot: 'lunch' as const, kcal: 700 },
    { slot: 'dinner' as const, kcal: 800 },
  ]
  let seq = 0
  // registered：登録した日（日本時間の昼）
  const want = (date: string, total: number, registered: string, over: Partial<MonthlyWantRow> = {}): MonthlyWantRow => ({
    id: `s${seq++}`,
    user_id: 'u',
    kind: 'other',
    scheduled_date: date,
    times_per_week: null,
    label: 'チート',
    is_active: true,
    created_at: `${registered}T03:00:00Z`,
    cheat_type: 'addon',
    replace_slot: null,
    items: null,
    total_kcal: total,
    ...over,
  })
  const light = (log_date: string, slot: 'morning' | 'lunch' | 'dinner' = 'dinner') => ({ log_date, slot, choice: 'light' as const })
  const ex = (log_date: string, points: number) => ({ log_date, points })
  const share = (date: string, over: Partial<Parameters<typeof calcTodayShare>[0]> = {}) =>
    calcTodayShare({ date, wants: [], mealLogs: [], exerciseLogs: [], slotTargets, ...over })
  const dec = (d: number) => `2026-12-${String(d).padStart(2, '0')}`

  // 月初より前（11月）に登録した、28日の予定 3,000kcal
  const plan3000 = want('2026-12-28', 3000, '2026-11-20')

  it('端数：n 日分の合計がもとの kcal とぴったり合う', () => {
    let sum = 0
    for (let k = 1; k <= 31; k++) sum += splitPlannedShare(3000, k, 31)
    expect(sum).toBe(3000)
    expect(splitPlannedShare(3000, 1, 31)).toBe(97)
    expect(splitPlannedShare(3000, 3, 31)).toBe(96)
  })

  it('12月、月初に予定3,000kcal：1日分は97前後で、31日分の合計が3,000ちょうど', () => {
    const shares = Array.from({ length: 31 }, (_, i) => share(dec(i + 1), { wants: [plan3000] }).breakdown.plannedShare)
    expect(shares[0]).toBe(97)
    for (const v of shares) expect(Math.abs(v - 97)).toBeLessThanOrEqual(1)
    expect(shares.reduce((a, b) => a + b, 0)).toBe(3000)
    // 何も貯めなければ、月末の日の今日の分は3,000
    expect(share(dec(31), { wants: [plan3000] }).target).toBe(3000)
  })

  describe('すきまチート・貯めた分・多めに貯めた分', () => {
    const wants = [plan3000, want(dec(2), 200, dec(2))]
    const exerciseLogs = [ex(dec(1), 97)] // 1日の分はちょうど貯めた

    it('2日にすきまチート200kcal・貯めた150 → 2日の今日の分297、3日に147が乗る', () => {
      const d2 = share(dec(2), { wants, exerciseLogs, mealLogs: [light(dec(2))] })
      expect(d2.target).toBe(297)
      expect(d2.breakdown).toEqual({ plannedShare: 97, sameDay: 200, carryOver: 0 })
      expect(d2.saved).toBe(150)
      expect(d2.remaining).toBe(147)
      expect(d2.nextCarry).toBe(147)
      const d3 = share(dec(3), { wants, exerciseLogs, mealLogs: [light(dec(2))] })
      expect(d3.breakdown.carryOver).toBe(147)
      expect(d3.target).toBe(96 + 147)
    })

    describe('多めに貯めた分は次の日に持ち越さない（v2.8.4）', () => {
      // 3日：今日の分97（予定の1日分だけ）に300貯めた
      const plan = [plan3000]
      const mealLogs = [light(dec(3), 'lunch'), light(dec(3), 'dinner')]
      const exs = [ex(dec(1), 97), ex(dec(2), 97)]

      it('3日に今日の分97・貯めた分300 → 3日は「＋203kcal 多め」、4日の今日の分は97のまま', () => {
        const d3 = share(dec(3), { wants: plan, exerciseLogs: exs, mealLogs })
        expect(d3.target).toBe(96)
        expect(d3.extra).toBe(204)
        expect(d3.nextCarry).toBe(0)
        expect(getTodayShareState(d3)).toBe('extra')
        const d4 = share(dec(4), { wants: plan, exerciseLogs: exs, mealLogs })
        expect(d4.breakdown).toEqual({ plannedShare: 97, sameDay: 0, carryOver: 0 })
        expect(d4.target).toBe(97) // 前の日の多めは引かない
        expect(d4.saved).toBe(0)
        expect(d4.remaining).toBe(97)
        expect(getTodayShareState(d4)).toBe('short')
        expect(describeTodayShareToast(d4)).toBe('今日の分まで、あと97kcal')
      })

      it('指示書の例：今日の分97・貯めた分300 → ＋203kcal 多め。次の日は97のまま', () => {
        // 1日に登録した、月末（31日）までの予定3,007kcal → 1日の分は97
        const w = [want(dec(31), 3007, '2026-11-30')]
        const d1 = share(dec(1), { wants: w, mealLogs: [light(dec(1), 'lunch'), light(dec(1), 'dinner')] })
        expect(d1.target).toBe(97)
        expect(d1.extra).toBe(203)
        expect(describeTodayShareToast(d1)).toBe('＋203kcal 多めに貯めました')
        const d2 = share(dec(2), { wants: w, mealLogs: [light(dec(1), 'lunch'), light(dec(1), 'dinner')] })
        expect(d2.target).toBe(97)
        // 2日にメシため1回 → ✓（多め）がつくのは、今日の分がそれ以下のときだけ
        const d2b = share(dec(2), { wants: w, mealLogs: [light(dec(1), 'lunch'), light(dec(1), 'dinner'), light(dec(2))] })
        expect(d2b.extra).toBe(53)
      })

      it('今日の分が大きい日は、前の日に多めに貯めていてもメシため1回では届かない', () => {
        const w = [plan3000, want(dec(4), 400, dec(4))] // 4日にすきまチート400
        const d4 = share(dec(4), { wants: w, exerciseLogs: exs, mealLogs: [...mealLogs, light(dec(4))] })
        expect(d4.target).toBe(497)
        expect(d4.remaining).toBe(347)
        expect(getTodayShareState(d4)).toBe('short')
      })

      it('3日に今日の分297・貯めた分150 → 4日に147が乗る（足りない分は今までどおり）', () => {
        const w = [plan3000, want(dec(3), 201, dec(3))]
        const d3 = share(dec(3), { wants: w, exerciseLogs: exs, mealLogs: [light(dec(3))] })
        expect(d3.target).toBe(297)
        expect(d3.nextCarry).toBe(147)
        const d4 = share(dec(4), { wants: w, exerciseLogs: exs, mealLogs: [light(dec(3))] })
        expect(d4.breakdown.carryOver).toBe(147)
        expect(d4.target).toBe(97 + 147)
      })

      it('多めに貯めた日が続いても、月の分がぜんぶ貯まれば monthAllDone になる', () => {
        // 28日の予定600（11月に登録）。1〜4日に毎日150貯めると、4日で600に届く
        const w = [want(dec(28), 600, '2026-11-20')]
        const meals = [1, 2, 3, 4].map((d) => light(dec(d)))
        const d3 = share(dec(3), { wants: w, mealLogs: meals })
        expect(d3.extra).toBeGreaterThan(0)
        expect(d3.monthAllDone).toBe(false)
        const d4 = share(dec(4), { wants: w, mealLogs: meals })
        expect(d4.monthAllDone).toBe(true)
        expect(getTodayShareState(d4)).toBe('monthDone')
        // 5日は何も貯めなくても、月の分はぜんぶ貯まったまま
        expect(share(dec(5), { wants: w, mealLogs: meals }).monthAllDone).toBe(true)
      })

      it("'prior'（前に多めに貯めた分で足りている）の状態はない", () => {
        const d4 = share(dec(4), { wants: plan, exerciseLogs: exs, mealLogs })
        expect(getTodayShareState(d4)).not.toBe('prior')
        expect(describeTodayShareToast(d4)).not.toContain('前に多めに貯めた分')
        expect(Object.keys(d4.breakdown)).toEqual(['plannedShare', 'sameDay', 'carryOver'])
      })
    })
  })

  describe('月末まで7日を切った予定のチート（v2.8.4）', () => {
    it('31日の月、28日に登録した700kcal → 28〜31日に100ずつ（合計400）、翌月の持ち越しに300', () => {
      const wants = [want(dec(30), 700, dec(28))]
      const shares = [28, 29, 30, 31].map((d) => share(dec(d), { wants }).breakdown.plannedShare)
      expect(shares).toEqual([100, 100, 100, 100])
      expect(share(dec(27), { wants }).breakdown.plannedShare).toBe(0)
      // 何も貯めなければ、31日の今日の分は400（残りの300は配らない）
      expect(share(dec(31), { wants }).target).toBe(400)
      // 翌月（1月）に先月の分として700（配った400＋配りきれなかった300）が入る
      const jan = calcTodayShare({ date: '2027-01-01', wants, mealLogs: [], exerciseLogs: [], slotTargets })
      expect(jan.hasCheats).toBe(true)
      const carry = calcMonthCheatStatus({ year: 2027, month: 1, today: '2027-01-01', wants, mealLogs: [], exerciseLogs: [], slotTargets })
      expect(carry.carryoverKcal).toBe(700)
    })

    it('28〜31日に100ずつ貯めた → 翌月の持ち越しは配りきれなかった300', () => {
      const wants = [want(dec(30), 700, dec(28))]
      const exerciseLogs = [28, 29, 30, 31].map((d) => ex(dec(d), 100))
      const last = share(dec(31), { wants, exerciseLogs })
      expect(last.nextCarry).toBe(0)
      const jan = calcMonthCheatStatus({ year: 2027, month: 1, today: '2027-01-01', wants, mealLogs: [], exerciseLogs, slotTargets })
      expect(jan.carryoverKcal).toBe(300)
    })

    it('予定の日のカードの下の1行：月末までに配りきれないときは「来月まで」', () => {
      const wants = [want(dec(30), 700, dec(28), { label: 'ワイン1本×4＋レモンサワー＋生ハム' })]
      const d30 = share(dec(30), { wants })
      expect(d30.plannedToday.map((p) => [p.share, p.spillsOver])).toEqual([[100, true]])
      expect(describePlannedShareLine(d30.plannedToday)).toBe('ワイン1本×4＋レモンサワー…の分は、来月まで1日100kcalずつ貯めます')
    })

    it('24日に登録した700kcal（月末まで8日）→ 今までどおり8日で割る', () => {
      const wants = [want(dec(30), 700, dec(24))]
      const shares = Array.from({ length: 8 }, (_, i) => share(dec(24 + i), { wants }).breakdown.plannedShare)
      expect(shares.reduce((a, b) => a + b, 0)).toBe(700)
      for (const v of shares) expect(Math.abs(v - 87.5)).toBeLessThanOrEqual(1)
      expect(share(dec(31), { wants }).target).toBe(700)
      expect(share(dec(30), { wants }).plannedToday[0].spillsOver).toBe(false)
    })
  })

  describe('予定のチートの日の1行（v2.8.4）', () => {
    it('1件：「ワイン1杯×4の分は、月末まで1日88kcalずつ貯めます」', () => {
      const wants = [want(dec(5), 360, '2026-11-20', { label: 'ワイン1杯×4' })]
      const d5 = share(dec(5), { wants })
      expect(d5.plannedToday).toHaveLength(1)
      expect(describePlannedShareLine(d5.plannedToday)).toBe(
        `ワイン1杯×4の分は、月末まで1日${d5.plannedToday[0].share}kcalずつ貯めます`
      )
    })

    it('2件以上：「今日のチート2件の分は、…」。1日分は合計', () => {
      const wants = [want(dec(5), 3100, '2026-11-20'), want(dec(5), 620, '2026-11-20')]
      const d5 = share(dec(5), { wants })
      expect(describePlannedShareLine(d5.plannedToday)).toBe('今日のチート2件の分は、月末まで1日120kcalずつ貯めます')
      expect(describePlannedShareLine(d5.plannedToday, false)).toBe('この日のチート2件の分は、月末まで1日120kcalずつ貯めます')
    })

    it('当日に入れたチート・予定の日でない日・先月の分は出さない', () => {
      expect(share(dec(5), { wants: [want(dec(5), 500, dec(5))] }).plannedToday).toEqual([])
      expect(share(dec(4), { wants: [want(dec(5), 500, '2026-11-20')] }).plannedToday).toEqual([])
      expect(share(dec(1), { wants: [want('2026-11-10', 620, '2026-11-10')] }).plannedToday).toEqual([])
      expect(describePlannedShareLine([])).toBeNull()
    })
  })

  it('15日に予定を登録 → 15日から月末までで割る', () => {
    const wants = [want(dec(20), 1700, dec(15))] // 17日で割ると100
    expect(share(dec(14), { wants }).breakdown.plannedShare).toBe(0)
    expect(share(dec(14), { wants }).hasCheats).toBe(false)
    expect(share(dec(15), { wants }).breakdown.plannedShare).toBe(100)
    expect(share(dec(31), { wants }).target).toBe(1700)
  })

  it('予定の日より前に登録した🔥チートが、二重に数えられない', () => {
    // 20日の夜に1,300kcal（目安800との差の500）。meal_logs にも hearty がある
    const wants = [want(dec(20), 1300, dec(10), { cheat_type: 'replace', replace_slot: 'dinner' })]
    const mealLogs = [{ log_date: dec(20), slot: 'dinner' as const, choice: 'hearty' as const }]
    expect(share(dec(20), { wants, mealLogs }).breakdown.sameDay).toBe(0)
    expect(share(dec(31), { wants, mealLogs }).target).toBe(500)
  })

  it('当日の🔥チート（予定なし）は当日のチートになる', () => {
    const mealLogs = [{ log_date: dec(5), slot: 'lunch' as const, choice: 'hearty' as const }]
    expect(share(dec(5), { mealLogs }).breakdown).toEqual({ plannedShare: 0, sameDay: 300, carryOver: 0 })
    // 品つきの🔥チートを当日に足したとき（目安との差）
    const wants = [want(dec(5), 1000, dec(5), { cheat_type: 'replace', replace_slot: 'dinner' })]
    expect(share(dec(5), { wants }).breakdown.sameDay).toBe(200)
  })

  it('過去日にさかのぼって足したすきまチートは、その日の当日のチートになる', () => {
    const wants = [want(dec(3), 200, dec(6))]
    expect(share(dec(3), { wants }).breakdown.sameDay).toBe(200)
    expect(share(dec(3), { wants }).breakdown.plannedShare).toBe(0)
    expect(share(dec(2), { wants }).target).toBe(0)
    expect(share(dec(4), { wants }).breakdown.carryOver).toBe(200)
  })

  it('先月からの持ち越しが月初から配られる', () => {
    const wants = [want('2026-11-10', 620, '2026-11-10')] // 11月にまだの分620 → 12月に持ち越し
    const d1 = share(dec(1), { wants })
    expect(d1.breakdown.plannedShare).toBe(20)
    expect(d1.hasCheats).toBe(true)
    expect(share(dec(31), { wants }).target).toBe(620)
  })

  it('チートが0件 → hasCheats false、今日の分0', () => {
    const s = share(dec(5), { mealLogs: [light(dec(5))] })
    expect(s.hasCheats).toBe(false)
    expect(s.target).toBe(0)
    expect(s.saved).toBe(150)
    expect(s.monthAllDone).toBe(false)
    expect(describeTodayShareToast(s, { kind: 'meshitame' })).toBe('🐷 メシため。今日は ＋150kcal 貯めました')
  })

  it('予定を含めてぜんぶ貯まった → monthAllDone true', () => {
    const wants = [want(dec(20), 300, '2026-11-25')]
    const mealLogs = [light(dec(2), 'lunch'), light(dec(2), 'dinner')]
    expect(share(dec(1), { wants, mealLogs }).monthAllDone).toBe(false)
    const d2 = share(dec(2), { wants, mealLogs })
    expect(d2.monthAllDone).toBe(true)
    expect(describeTodayShareToast(d2)).toBe('今月のチート分、貯熱完了！')
  })

  it('整合性：月末の残り＋配りきれなかった分は、◯月のチートの「まだの分」と同じ', () => {
    // 多めに貯めた日がない（多めは次の日に持ち越さないので、月の分とずれないように）記録で確かめる
    const wants = [
      plan3000,
      want(dec(2), 200, dec(2)),
      want(dec(8), 1300, dec(1), { cheat_type: 'replace', replace_slot: 'dinner' }),
      want(dec(12), 450, dec(15)),
      want('2026-11-10', 400, '2026-11-10'),
      want(dec(30), 700, dec(28)), // 28日に登録。28〜31日に100ずつ、配りきれない300
    ]
    const mealLogs = [
      ...Array.from({ length: 12 }, (_, i) => light(dec(i + 18))),
      { log_date: dec(5), slot: 'lunch' as const, choice: 'hearty' as const },
      { log_date: dec(8), slot: 'dinner' as const, choice: 'hearty' as const },
    ]
    const exerciseLogs = [ex(dec(4), 50)]
    for (let d = 1; d <= 31; d++) {
      expect(share(dec(d), { wants, mealLogs, exerciseLogs }).extra).toBe(0)
    }
    const last = share(dec(31), { wants, mealLogs, exerciseLogs })
    const status = calcMonthCheatStatus({ year: 2026, month: 12, today: dec(31), wants, mealLogs, exerciseLogs, slotTargets })
    expect(last.nextCarry).toBeGreaterThan(0)
    expect(last.nextCarry + 300).toBe(status.pendingKcal)
  })

  describe('今日の分が0の日（予定も当日もない）', () => {
    // 11月に登録した28日の予定10kcal。31日で割ると15日の分は0。14日までの分（5kcal）は14日に貯めてある
    const wants = [want(dec(28), 10, '2026-11-20')]
    const exerciseLogs = [ex(dec(14), 5)]

    it('チートはあるが今日の分が0 → 「今日の分はありません」（✓・緑の棒なし）', () => {
      const s = share(dec(15), { wants, exerciseLogs })
      expect(s.hasCheats).toBe(true)
      expect(s.monthAllDone).toBe(false)
      expect(s.breakdown.plannedShare).toBe(0)
      expect(s.target).toBe(0)
      expect(s.remaining).toBe(0)
      expect(getTodayShareState(s)).toBe('none')
      expect(describeTodayShareToast(s)).toBe('今日の分はありません')
    })

    it('チートがない日に貯めた → 「今日は ＋150kcal 貯めました」', () => {
      const s = share(dec(15), { mealLogs: [light(dec(15))] })
      expect(s.target).toBe(0)
      expect(s.extra).toBe(150)
      expect(getTodayShareState(s)).toBe('none')
      expect(describeTodayShareToast(s, { kind: 'meshitame' })).toBe('🐷 メシため。今日は ＋150kcal 貯めました')
    })
  })

  describe('トースト', () => {
    const base = {
      target: 180,
      saved: 120,
      remaining: 60,
      extra: 0,
      breakdown: { plannedShare: 180, sameDay: 0, carryOver: 0 },
      nextCarry: 60,
      monthAllDone: false,
      hasCheats: true,
      plannedToday: [],
    }
    it('届いていない・ちょうど・多め', () => {
      expect(describeTodayShareToast(base, { kind: 'meshitame' })).toBe('🐷 メシため。今日の分まで、あと60kcal')
      expect(describeTodayShareToast({ ...base, saved: 180, remaining: 0 })).toBe('今日の分、貯まりました')
      expect(describeTodayShareToast({ ...base, saved: 270, remaining: 0, extra: 90 })).toBe('＋90kcal 多めに貯めました')
      const walk = { kind: 'exercise', log: { exercise_type: 'walking', minutes: 30, steps: null, points: 150 } } as const
      expect(describeTodayShareToast(base, walk)).toBe('🏃 うごため 30分。今日の分まで、あと60kcal')
    })

    it('優先順：貯熱完了 → 今日の分0 → あと → 多め → ちょうど', () => {
      expect(describeTodayShareToast({ ...base, saved: 270, remaining: 0, extra: 90, monthAllDone: true })).toBe('今月のチート分、貯熱完了！')
      const zero = { ...base, target: 0, remaining: 0, breakdown: { ...base.breakdown, plannedShare: 0 } }
      expect(describeTodayShareToast({ ...zero, extra: 120 })).toBe('今日は ＋120kcal 貯めました')
      expect(describeTodayShareToast({ ...base, saved: 0, remaining: 180 })).toBe('今日の分まで、あと180kcal')
    })
  })
})

describe('すきまチートのワンタップ（v2.8.2）', () => {
  let seq = 0
  const row = (date: string, names: string[], over: Partial<MonthlyWantRow> = {}) => ({
    items: names.map((name) => ({ genre: 'alcohol', name, kcal: 100, qty: 1 })),
    scheduled_date: date,
    is_active: true,
    cheat_type: 'addon' as const,
    replace_slot: null,
    created_at: `${date}T00:00:${String(seq++).padStart(2, '0')}Z`,
    ...over,
  })

  it('直近60日のすきまチートで足した回数の多い順。同じ回数なら最近のもの', () => {
    const rows = [
      row('2026-11-10', ['ビール', 'ワイン']),
      row('2026-11-12', ['ビール']),
      row('2026-11-15', ['梅酒']),
      row('2026-11-14', ['ワイン']),
      row('2026-11-18', ['日本酒']),
      row('2026-11-18', ['焼肉'], { cheat_type: 'replace', replace_slot: 'dinner' }), // 食事のチートは数えない
      row('2026-09-01', ['古い']), // 60日より前
      row('2026-11-25', ['先の予定']), // 今日より後
      { ...row('2026-11-11', ['取り消し']), is_active: false },
    ]
    expect(pickQuickCheatItems(rows, '2026-11-20').map((p) => p.name)).toEqual(['ワイン', 'ビール', '日本酒']) // ビール・ワインは2回ずつ。ワインのほうが最近
  })

  it('足りない分は ハイボール1杯・ビール350ml・せんべい3枚 で埋める（同じ品は重ねない）', () => {
    const picked = pickQuickCheatItems([row('2026-11-18', ['ビール350ml'])], '2026-11-20')
    expect(picked.map((p) => p.name)).toEqual(['ビール350ml', 'ハイボール1杯', 'せんべい3枚'])
    const none = pickQuickCheatItems([], '2026-11-20')
    expect(none).toEqual([
      { genre: 'alcohol', name: 'ハイボール1杯', kcal: 80 },
      { genre: 'alcohol', name: 'ビール350ml', kcal: 140 },
      { genre: 'sweets', name: 'せんべい3枚', kcal: 150 },
    ])
  })
})

describe('その日の中身（v2.8.4）', () => {
  const slotTargets = [
    { slot: 'morning' as const, kcal: 400 },
    { slot: 'lunch' as const, kcal: 600 },
    { slot: 'dinner' as const, kcal: 800 },
  ]
  const row = (over: Partial<MonthlyWantRow>): MonthlyWantRow => ({
    id: 'r',
    user_id: 'u',
    kind: 'other',
    scheduled_date: '2026-12-05',
    times_per_week: null,
    label: 'チート',
    is_active: true,
    created_at: '2026-12-05T03:00:00Z',
    cheat_type: 'addon',
    replace_slot: null,
    items: null,
    total_kcal: 0,
    ...over,
  })
  const exLog = (over: Partial<ExerciseLogRow>): ExerciseLogRow => ({
    id: 'e',
    user_id: 'u',
    log_date: '2026-12-05',
    exercise_type: 'walking',
    minutes: 45,
    steps: null,
    points: 225,
    created_at: '2026-12-05T10:00:00Z',
    ...over,
  })

  it('0kcalの食事のチートは「いつもの昼ごはんの範囲」。すきまチートは0でも kcal', () => {
    expect(describeCheatCost('lunch', 0)).toBe('いつもの昼ごはんの範囲')
    expect(describeCheatCost('morning', 0)).toBe('いつもの朝ごはんの範囲')
    expect(describeCheatCost('dinner', 0)).toBe('いつもの夜ごはんの範囲')
    expect(describeCheatCost('lunch', 180)).toBe('180kcal')
    expect(describeCheatCost('extra', 2380)).toBe('2,380kcal')
    expect(describeCheatCost('extra', 0)).toBe('0kcal')
  })

  it('/?date= は7日前〜今日の正しい日付だけ。それ以外は今日', () => {
    const today = '2026-12-05'
    expect(parseViewDateParam('2026-12-03', today)).toBe('2026-12-03')
    expect(parseViewDateParam('2026-11-28', today)).toBe('2026-11-28') // 7日前
    expect(parseViewDateParam('2026-11-27', today)).toBe(today) // 8日前
    expect(parseViewDateParam('2026-12-06', today)).toBe(today) // 未来
    expect(parseViewDateParam('2026-02-30', '2026-03-02')).toBe('2026-03-02') // ない日
    expect(parseViewDateParam('20261203', today)).toBe(today)
    expect(parseViewDateParam('abc', today)).toBe(today)
    expect(parseViewDateParam(null, today)).toBe(today)
  })

  it('「12月5日（土）」', () => {
    expect(formatMonthDayWeekdayJa('2026-12-05')).toBe('12月5日（土）')
  })

  it('うごための書き方', () => {
    expect(formatExerciseChip({ exercise_type: 'walking', minutes: 45, steps: null })).toBe('🚶45分')
    expect(describeExerciseLine({ exercise_type: 'walking', minutes: 45, steps: null })).toBe('🚶 ウォーキング 45分')
  })

  it('体重・朝昼夜・すきまチート・うごため・貯めた分をまとめる', () => {
    const date = '2026-12-05'
    const wants = [
      row({ id: 'lunch', cheat_type: 'replace', replace_slot: 'lunch', label: 'ダブルバーガー＋ポテトM', total_kcal: 550 }),
      row({ id: 'extra', label: 'ワイン1本×4＋レモンサワー', total_kcal: 2380 }),
      row({ id: 'other-day', scheduled_date: '2026-12-06', total_kcal: 500 }),
    ]
    const mealLogs: MealLogRow[] = [
      { id: 'm1', user_id: 'u', log_date: date, slot: 'morning', choice: 'light', created_at: '' },
      { id: 'm2', user_id: 'u', log_date: date, slot: 'lunch', choice: 'hearty', created_at: '' },
      { id: 'm3', user_id: 'u', log_date: '2026-12-04', slot: 'dinner', choice: 'normal', created_at: '' },
    ]
    const d = buildDayDetail({
      date,
      wants,
      mealLogs,
      exerciseLogs: [exLog({}), exLog({ id: 'e2', log_date: '2026-12-04' })],
      weightLogs: [{ measured_at: date, weight_kg: 82.4 }, { measured_at: '2026-12-04', weight_kg: 82.9 }],
      slotTargets,
    })
    expect(d.weightKg).toBe(82.4)
    expect(d.meals.map((m) => [m.slot, m.choice, m.cheats.map((c) => c.key)])).toEqual([
      ['morning', 'light', []],
      ['lunch', 'hearty', ['lunch']], // 品つきがあるので hearty の300は出さない
      ['dinner', null, []],
    ])
    expect(d.meals[1].cheats[0].costKcal).toBe(0)
    expect(describeCheatCost(d.meals[1].cheats[0].place, d.meals[1].cheats[0].costKcal)).toBe('いつもの昼ごはんの範囲')
    expect(d.extras.map((c) => c.costKcal)).toEqual([2380])
    expect(d.exercises.map((l) => l.id)).toEqual(['e'])
    expect(d.savedKcal).toBe(150 + 225)
  })

  it('体重の記録がない日は null', () => {
    const d = buildDayDetail({ date: '2026-12-05', wants: [], mealLogs: [], exerciseLogs: [], weightLogs: [], slotTargets })
    expect(d.weightKg).toBeNull()
    expect(d.meals.every((m) => m.choice === null && m.cheats.length === 0)).toBe(true)
  })
})
