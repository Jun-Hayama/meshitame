'use client'

// 今日の画面の「今日の分」カード（docs/v2-spec.md v2.8.2・v2.8.3）。計算は lib/calories.ts の calcTodayShare で済ませて出すだけ
// 色：黄色（amber-400）＝これから貯める、緑（emerald）＝貯まった。赤やマイナスの数字は使わない
// カードを押すと内訳のシート。右上の「今月のチート ›」はチートのタブ（/wants）へ

import { useState } from 'react'
import { getTodayShareState, type TodayShareState } from '@/lib/calories'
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
  const state = getTodayShareState(share)
  const reached = state === 'extra' || state === 'prior' || state === 'exact'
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

        {state === 'monthDone' ? (
          <>
            <p className="text-emerald-400 font-bold mt-3">今月のチート分、貯熱完了！</p>
            {share.saved > 0 && <p className="text-stone-400 text-xs mt-1">{dayWord}は ＋{num(share.saved)}kcal 貯めました</p>}
          </>
        ) : state === 'none' ? (
          <>
            <p className="text-stone-300 text-sm mt-3">{dayWord}の分はありません</p>
            {share.saved > 0 && <p className="text-stone-400 text-xs mt-1">{dayWord}は ＋{num(share.saved)}kcal 貯めました</p>}
          </>
        ) : (
          <ShareBody share={share} state={state} dayWord={dayWord} />
        )}
      </div>

      {open && <ShareSheet share={share} dayWord={dayWord} onClose={() => setOpen(false)} />}
    </>
  )
}

// 貯めた分 = 前に多めに貯めた分（今日の分に当てた量）＋ その日に貯めた分（v2.8.3）
function ShareBody({ share, state, dayWord }: { share: TodayShare; state: TodayShareState; dayWord: string }) {
  const { target, remaining, extra } = share
  const filled = share.breakdown.priorExtra + share.saved
  const short = state === 'short'
  const numColor = short ? 'text-amber-400' : 'text-emerald-400'

  return (
    <div className="mt-2">
      <p className="flex items-baseline gap-1">
        <span className={`text-3xl font-bold tabular-nums ${numColor}`}>{num(filled)}</span>
        <span className="text-stone-500 text-sm">/ {num(target)}kcal</span>
      </p>

      <div className="mt-2">
        {short ? (
          // 外枠（点線）＝貯めたい分、中＝貯めた分
          <div className="relative h-3 rounded-full border border-dashed border-amber-400 overflow-hidden">
            <div className="absolute inset-y-0 left-0 bg-amber-400 transition-all" style={{ width: pct(filled / target) }} />
          </div>
        ) : state === 'extra' ? (
          // 全体＝貯めた分。今日の分の位置に2pxの区切り、手前は emerald-400、先は emerald-200
          <div className="relative h-3 rounded-full overflow-hidden flex">
            <div className="bg-emerald-400" style={{ width: pct(target / filled) }} />
            <div className="w-0.5 shrink-0 bg-stone-900" />
            <div className="flex-1 bg-emerald-200" />
          </div>
        ) : (
          <div className="h-3 rounded-full bg-emerald-400" />
        )}
      </div>

      <p className={`text-xs mt-2 ${short ? 'text-amber-400 font-bold' : 'text-emerald-400'}`}>
        {short
          ? `あと${num(remaining)}kcal`
          : state === 'extra'
            ? `＋${num(extra)}kcal 多めに貯めました`
            : state === 'prior'
              ? `前に多めに貯めた分で、${dayWord}の分は足りています`
              : `${dayWord}の分、貯まりました`}
      </p>
    </div>
  )
}

type SheetRow = { label: string; kcal: number; note?: string }

// 内訳のシート。上に今日の分の内訳、下に貯めた分の内訳。0の行は出さない
function ShareSheet({ share, dayWord, onClose }: { share: TodayShare; dayWord: string; onClose: () => void }) {
  const isToday = dayWord === '今日'
  const { plannedShare, sameDay, carryOver, priorExtra } = share.breakdown
  const shareRows: SheetRow[] = [
    { label: '予定のチートの分', kcal: plannedShare },
    { label: isToday ? '今日足したチート' : 'この日に足したチート', kcal: sameDay },
    { label: isToday ? '昨日までの残り' : '前の日までの残り', kcal: carryOver },
  ].filter((r) => r.kcal > 0)
  const savedRows: SheetRow[] = [
    { label: 'これまでに多めに貯めた分', kcal: priorExtra, note: `${dayWord}の分に当てています` },
    { label: isToday ? '今日貯めた分' : 'この日に貯めた分', kcal: share.saved },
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
        {shareRows.length === 0 ? <p className="text-stone-500 text-sm">{dayWord}の分はありません</p> : <SheetRows rows={shareRows} />}
        {savedRows.length > 0 && (
          <div className="mt-4 pt-3 border-t border-stone-800">
            <p className="text-stone-400 text-xs mb-2">
              貯めた分 <span className="text-emerald-400 tabular-nums">{num(priorExtra + share.saved)}kcal</span>
            </p>
            <SheetRows rows={savedRows} />
          </div>
        )}
      </div>
    </div>
  )
}

function SheetRows({ rows }: { rows: SheetRow[] }) {
  return (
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
  )
}
