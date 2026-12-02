'use client'

// 今日の画面の「今日の分」カード（docs/v2-spec.md v2.8.2）。計算は lib/calories.ts の calcTodayShare で済ませて出すだけ
// 色：黄色（amber-400）＝これから貯める、緑（emerald）＝貯まった。赤やマイナスの数字は使わない
// カードを押すと内訳のシート。右上の「今月のチート ›」はチートのタブ（/wants）へ

import { useState } from 'react'
import type { TodayShare } from '@/types'

const num = (n: number) => n.toLocaleString('ja-JP')
const pct = (r: number) => `${Math.min(1, Math.max(0, r)) * 100}%`

export function TodayShareCard({
  share,
  isToday,
  onOpenMonth,
}: {
  share: TodayShare
  isToday: boolean
  onOpenMonth: () => void
}) {
  const [open, setOpen] = useState(false)
  const { target, saved, remaining, extra } = share
  const reached = share.hasCheats && !share.monthAllDone && remaining === 0
  const dayWord = isToday ? '今日' : 'この日'

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') setOpen(true)
        }}
        className="bg-stone-900 rounded-2xl px-4 py-4 cursor-pointer"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-stone-300">
            {dayWord}の分{reached && <span className="text-emerald-400 ml-1">✓</span>}
          </h2>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenMonth()
            }}
            onKeyDown={(e) => e.stopPropagation()}
            className="text-stone-400 text-xs -my-2 py-2 pl-2"
          >
            今月のチート ›
          </button>
        </div>

        {share.monthAllDone ? (
          <>
            <p className="text-emerald-400 font-bold mt-3">今月のチート分、貯熱完了！</p>
            {saved > 0 && <p className="text-stone-400 text-xs mt-1">{dayWord}は ＋{num(saved)}kcal 貯めました</p>}
          </>
        ) : !share.hasCheats ? (
          <>
            <p className="text-stone-300 text-sm mt-3">{dayWord}の分はありません</p>
            {saved > 0 && <p className="text-stone-400 text-xs mt-1">{dayWord}は ＋{num(saved)}kcal 貯めました</p>}
          </>
        ) : (
          <ShareBody target={target} saved={saved} remaining={remaining} extra={extra} dayWord={dayWord} />
        )}
      </div>

      {open && <ShareSheet share={share} dayWord={dayWord} onClose={() => setOpen(false)} />}
    </>
  )
}

function ShareBody({
  target,
  saved,
  remaining,
  extra,
  dayWord,
}: {
  target: number
  saved: number
  remaining: number
  extra: number
  dayWord: string
}) {
  const short = remaining > 0
  const numColor = short ? 'text-amber-400' : 'text-emerald-400'

  return (
    <div className="mt-2">
      <p className="flex items-baseline gap-1">
        <span className={`text-3xl font-bold tabular-nums ${numColor}`}>{num(saved)}</span>
        <span className="text-stone-500 text-sm">/ {num(target)}kcal</span>
      </p>

      <div className="mt-2">
        {short ? (
          // 外枠（点線）＝貯めたい分、中＝貯めた分
          <div className="relative h-3 rounded-full border border-dashed border-amber-400 overflow-hidden">
            <div className="absolute inset-y-0 left-0 bg-amber-400 transition-all" style={{ width: pct(saved / target) }} />
          </div>
        ) : extra > 0 ? (
          // 全体＝貯めた分。今日の分の位置に2pxの区切り、手前は emerald-400、先は emerald-200
          <div className="relative h-3 rounded-full overflow-hidden flex">
            {target > 0 && <div className="bg-emerald-400" style={{ width: pct(target / saved) }} />}
            {target > 0 && <div className="w-0.5 shrink-0 bg-stone-900" />}
            <div className="flex-1 bg-emerald-200" />
          </div>
        ) : (
          <div className="h-3 rounded-full bg-emerald-400" />
        )}
      </div>

      <p className={`text-xs mt-2 ${short ? 'text-amber-400 font-bold' : 'text-emerald-400'}`}>
        {short
          ? `あと${num(remaining)}kcal`
          : extra > 0
            ? `＋${num(extra)}kcal 多めに貯めました`
            : `${dayWord}の分、貯まりました`}
      </p>
    </div>
  )
}

// 内訳のシート。0の行は出さない
function ShareSheet({ share, dayWord, onClose }: { share: TodayShare; dayWord: string; onClose: () => void }) {
  const { plannedShare, sameDay, carryOver, priorExtra } = share.breakdown
  const rows: { label: string; kcal: number; note?: string }[] = [
    { label: '予定のチートの分', kcal: plannedShare },
    { label: dayWord === '今日' ? '今日足したチート' : 'この日に足したチート', kcal: sameDay },
    { label: dayWord === '今日' ? '昨日までの残り' : '前の日までの残り', kcal: carryOver },
    { label: 'これまでに多めに貯めた分', kcal: priorExtra, note: `${dayWord}の分から引いています` },
  ].filter((r) => r.kcal > 0)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div className="w-full max-w-md bg-stone-900 rounded-t-3xl px-5 pt-5 pb-10" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start mb-4">
          <h3 className="font-bold">
            {dayWord}の分 <span className="text-amber-400">{num(share.target)}kcal</span>
          </h3>
          <button type="button" onClick={onClose} className="text-stone-500 text-sm shrink-0 ml-3">
            閉じる
          </button>
        </div>
        {rows.length === 0 ? (
          <p className="text-stone-500 text-sm">{dayWord}の分はありません</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.label} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-stone-300">{r.label}</span>
                <span className="text-right shrink-0">
                  <span className="text-stone-100 tabular-nums">{num(r.kcal)}kcal</span>
                  {r.note && <span className="block text-stone-500 text-[11px]">{r.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {share.saved > 0 && (
          <p className="text-stone-400 text-xs mt-4 pt-3 border-t border-stone-800">
            {dayWord === '今日' ? '今日' : 'この日に'}貯めた分 {num(share.saved)}kcal
          </p>
        )}
      </div>
    </div>
  )
}
