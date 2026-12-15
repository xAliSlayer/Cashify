import { dateText, period, type Entry } from './finance.ts'

export const presets = ['today', 'week', 'month'] as const
export type Preset = (typeof presets)[number]

// Julian day numbers start their week on Monday. Saturday is the first column in Iran.
export const weekIndex = (date: number) => (date + 2) % 7

export function presetRange(day: number, preset: Preset) {
  const first = preset === 'month' ? period(day).first : preset === 'week' ? day - weekIndex(day) : day
  return { from: dateText(first, true), until: dateText(day, true), month: '' }
}

export function calendarDays(month: ReturnType<typeof period>, rows: readonly Entry[], today: number) {
  const days = Array.from({ length: month.last - month.first + 1 }, (_, i) => ({
    date: month.first + i,
    count: 0,
    spent: 0,
    income: 0,
    transfers: 0,
  }))
  for (const entry of rows) {
    const slot = days[entry.date - month.first]
    if (!slot || entry.date > today) continue
    slot.count++
    if (entry.kind === 'transfer') slot.transfers++
    else if (entry.kind === 'expense') slot.spent += entry.amount
    else slot.income += entry.amount
  }
  const highest = Math.max(...days.map((d) => d.spent))
  const peaks = highest ? days.filter((d) => d.spent === highest) : []
  return { days, peaks, highest }
}
