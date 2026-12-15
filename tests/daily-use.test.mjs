import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarDays, presetRange, weekIndex } from '../src/calendar.ts'
import {
  capState, categorySpending, dateText, empty, parseDate, period, purchasePlan, sample,
  setCap, totals, validate,
} from '../src/finance.ts'

const day = parseDate('1405/9/24')
const month = period(day)
const expense = (date, amount, id) => ({
  kind: 'expense', id, account: 'main', category: 'خرید', date, amount, to: '', note: '',
})

test('preview agrees with an independently recorded purchase without touching the original ledger', () => {
  const book = setCap(sample(day), month.key, 10_000_000, 'خرید')
  const original = structuredClone(book)
  const before = totals(book, day)
  const simulate = purchasePlan(book, before)
  assert.equal(before.daily, 1_081_428)
  assert.equal(simulate(3_500_000, 'خرید').daily, 581_428)
  assert.equal(simulate(8_000_000, 'خرید').spent - before.limit, 430_000)
  for (const amount of [1, 1_245_000, 3_245_000, 3_500_000, 7_570_000, 8_000_000, 60_000_000]) {
    const after = simulate(amount, 'خرید')
    const saved = validate({ ...book, entries: [expense(day, amount, 'new'), ...book.entries] })
    const actual = totals(saved, day)
    for (const field of ['total', 'daily', 'spent', 'available', 'left'])
      assert.equal(after[field], actual[field], `${field}, amount ${amount}`)
    const group = categorySpending(saved, actual).find(c => c.category === 'خرید')
    assert.equal(after.categorySpent, group.spent)
    assert.equal(after.categoryState, group.state)
    assert.equal(after.monthState, capState(actual.spent, actual.limit))
  }
  assert.deepEqual(book, original)
})

test('an uncapped purchase respects reserved cash on the last day, even with a category limit', () => {
  const book = setCap(empty(), month.key, 50, 'خرید')
  book.accounts.push({ id: 'main', name: 'کارت', opening: 1000 })
  book.goals.push({ id: 'g', name: 'سفر', saved: 600, target: 700 })
  const simulate = purchasePlan(validate(book), totals(book, month.last))
  const after = simulate(100, 'خرید')
  assert.equal(after.monthState, 'unset')
  assert.equal(after.categoryState, 'over')
  assert.equal(after.daily, 300)
  assert.equal(simulate(100, 'خوراک').categoryState, 'unset')
  assert.equal(simulate(500, 'خرید').daily, 0)
  assert.equal(simulate(1100, 'خرید').total, -100)
})

test('invalid and unsafe amounts cannot produce a plausible preview or draft', () => {
  const book = sample(day)
  const simulate = purchasePlan(book, totals(book, day))
  for (const n of [NaN, -2, 0, 1.25, Infinity, 1e15]) assert.equal(simulate(n, 'خرید'), null)
  assert.equal(simulate(100, 'حقوق'), null)
  const large = empty()
  large.accounts = Array.from({ length: 9 }, (_, i) => ({
    id: String(i), name: String(i), opening: 999_999_999_999_999,
  }))
  const projected = purchasePlan(validate(large), totals(large, day))
  assert.equal(projected(999_999_999_999_999, 'خرید'), null)
  assert.ok(projected(1, 'خرید'))
})

test('Saturday-first presets span a leap Esfand and restart on Saturday, not at Nowruz', () => {
  const friday = parseDate('1404/1/1')
  assert.equal(weekIndex(friday), 6)
  assert.equal(weekIndex(friday + 1), 0)
  assert.deepEqual(presetRange(friday, 'week'), { from: '۱۴۰۳/۱۲/۲۵', until: '۱۴۰۴/۰۱/۰۱', month: '' })
  assert.equal(presetRange(friday + 1, 'week').from, '۱۴۰۴/۰۱/۰۲')
  assert.equal(presetRange(day, 'today').from, '۱۴۰۵/۰۹/۲۴')
  assert.equal(presetRange(day, 'month').from, '۱۴۰۵/۰۹/۰۱')
  for (const [first, expected] of [['1404/1/1', 30], ['1405/1/1', 29]]) {
    const start = parseDate(first)
    const grid = calendarDays(period(start, -1), [], start)
    assert.equal(grid.days.length, expected)
    assert.equal(grid.days.at(-1).date, start - 1)
    assert.deepEqual(grid.peaks, [])
  }
})

test('day details combine expenses, mark income and transfers, keep tied peaks and exclude future rows', () => {
  const entries = [
    expense(day - 1, 30, 'a'), expense(day - 1, 70, 'b'), expense(day, 100, 'c'),
    { ...expense(day, 750, 'i'), kind: 'income', category: 'حقوق' },
    { ...expense(day, 999, 't'), kind: 'transfer', category: 'انتقال', to: 'card' },
    expense(day + 1, 5000, 'future'), expense(month.first - 1, 6000, 'past'),
  ]
  const { peaks, highest, days } = calendarDays(month, entries, day)
  assert.equal(highest, 100)
  assert.deepEqual(peaks.map(d => d.date), [day - 1, day])
  assert.deepEqual(days[23], { date: day, count: 3, income: 750, spent: 100, transfers: 1 })
  assert.equal(days[24].count, 0)
  const real = calendarDays(month, sample(day).entries, day)
  assert.equal(real.days.filter(d => d.spent).length, 12)
  assert.equal(real.highest, 6_500_000)
  assert.equal(dateText(real.peaks[0].date, true), '۱۴۰۵/۰۹/۱۲')
})
