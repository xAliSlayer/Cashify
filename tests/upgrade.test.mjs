import test from 'node:test'
import assert from 'node:assert/strict'
import { cleared, entryIndex, results } from '../src/filters.ts'
import {
  balance, capState, categorySpending, csv, dateText, empty, parseDate, period,
  price, sample, setCap, totals, trend, usageText, validate,
} from '../src/finance.ts'

const day = parseDate('1405/09/24')
const key = period(day).key
const fixture = () => ({
  ...empty(),
  accounts: [
    { id: 'a', name: 'کارت', opening: 100_000 },
    { id: 'b', name: 'نقدی', opening: 20_000 },
  ],
  entries: [
    { id: 't', kind: 'transfer', date: day, account: 'a', to: 'b', category: 'انتقال', amount: 2_000, note: '' },
    { id: 'x', kind: 'expense', date: day - 1, account: 'b', to: '', category: 'خوراک', amount: 800, note: 'کافه' },
    { id: 'i', kind: 'income', date: day - 6, account: 'a', to: '', category: 'حقوق', amount: 200_000, note: '' },
  ],
})

test('changes include the first day of every graph range, exclude the preceding day and ignore transfers', () => {
  for (const count of [7, 30, 90]) {
    const b = fixture()
    b.entries[2].date = day - count + 1
    b.entries.push({ ...b.entries[1], id: 'outside', date: day - count })
    const { points, diff } = trend(validate(b), day, count)
    assert.equal(points[0], 319_200)
    assert.equal(points.at(-1), 318_400)
    assert.equal(diff, 199_200)
  }
  assert.equal(trend(sample(day), day, 7).diff, 9_665_000)
})

test('balance totals agree with account cards after a clock rollback and at month end', () => {
  const b = fixture()
  const cutoff = day - 2
  assert.deepEqual(b.accounts.map(a => balance(b, a.id, cutoff)), [300000, 20000])
  assert.equal(totals(b, cutoff).total, 320000)
  assert.equal(totals(b, day, -1).total, 120000)
})

test('monthly and category caps use the exact 80% threshold, independent of rounded percentages', () => {
  for (const [spent, expected] of [[799, 'normal'], [800, 'warning'], [999, 'warning'], [1000, 'reached'], [1001, 'over']]) {
    const b = setCap(setCap(fixture(), key, 1000), key, 1000, 'خوراک')
    b.entries[1].amount = spent
    const p = totals(b, day)
    assert.equal(capState(p.spent, p.limit), expected)
    assert.equal(categorySpending(b, p).find(c => c.category === 'خوراک').state, expected)
  }
  assert.equal(capState(800, 1001), 'normal')
  assert.equal(capState(801, 1001), 'warning')
  assert.equal(capState(1, 0), 'unset')
  assert.equal(usageText(29, 100), '۲۹٪')
  assert.equal(usageText(79999, 100000), '۷۹٪')
  assert.equal(usageText(100001, 100000), 'بیش از ۱۰۰٪')
  assert.equal(usageText(999999999999998, 999999999999999), '۹۹٪')
})

test('category caps never change daily share, are month-specific and remove independently at zero', () => {
  const base = setCap(fixture(), key, 7_800)
  const b = setCap(setCap(base, key, 700, 'خوراک'), key, 600, 'خرید')
  assert.equal(totals(b, day).daily, 1000)
  assert.deepEqual(totals(b, day), totals(base, day))
  assert.ok(categorySpending(b, totals(b, day, -1)).every(c => c.state === 'unset'))
  const next = setCap(b, key, 0, 'خوراک')
  assert.deepEqual(next.categoryLimits[key], { خرید: 600 })
  assert.equal(b.categoryLimits[key]['خوراک'], 700)
  assert.equal(setCap(next, key, 0, 'خرید').categoryLimits[key], undefined)
  assert.equal(setCap(next, key, 0).limits[key], undefined)
  assert.equal(base.categoryLimits, undefined)
})

test('v1 ledgers still work and invalid category caps fail before restore', () => {
  const old = fixture()
  assert.deepEqual(validate(JSON.parse(JSON.stringify(old))), old)
  const capped = setCap(old, key, 1000, 'خوراک')
  assert.deepEqual(validate(JSON.parse(JSON.stringify(capped))), capped)
  for (const categoryLimits of [null, [], 1, { [key]: null }, { [key]: [] }, { '1405/13': {} },
    { [key]: { حقوق: 100 } }, ...[0, -1, 1.2, '100', 1e15].map(n => ({ [key]: { خوراک: n } }))])
    assert.throws(() => validate({ ...old, categoryLimits }))
  for (const bad of ['۱۲٬۳۴', '1٬234,567', '٬۱۲۳', '۱٬٬۲۳۴']) assert.ok(Number.isNaN(price(bad)))
})

test('Jalali searches normalize dates, local digits and Arabic spellings', () => {
  const b = fixture()
  b.entries[1].date = parseDate('1405/01/07')
  const index = entryIndex(b)
  for (const query of ['۱۴۰۵/۰۱/۰۷', '1405/1/7', '1405-01-07', '١٤٠٥-١-٧', 'كافه'])
    assert.deepEqual(results(index, { ...cleared, query }).entries.map(e => e.id), ['x'])
  assert.deepEqual(results(index, { ...cleared, month: '۱۴۰۵/۰۱' }).entries, [b.entries[1]])
  b.entries.splice(1, 1)
  const updated = results(entryIndex(b), { ...cleared, month: '۱۴۰۵/۰۱' })
  assert.equal(updated.month, '')
  assert.equal(updated.entries.length, 2)
})

test('date intervals are inclusive, invalid dates block results, and transfer endpoints both match', () => {
  const index = entryIndex(fixture())
  const get = patch => results(index, { ...cleared, ...patch })
  const same = get({ from: '۱۴۰۵/۹/۲۳', until: '1405-09-23', category: 'خوراک', account: 'b' })
  assert.equal(same.net, -800)
  assert.equal(same.entries.length, 1)
  assert.equal(get({ from: '1404/12/30' }).invalid, 'date')
  const reverse = get({ from: dateText(day, true), until: dateText(day - 1, true) })
  assert.equal(reverse.invalid, 'order')
  assert.equal(reverse.entries.length, 0)
  for (const account of ['a', 'b']) {
    const filtered = get({ kind: 'transfer', account })
    assert.equal(filtered.entries.length, 1)
    assert.deepEqual([filtered.income, filtered.spent, filtered.net], [0, 0, 0])
  }
})

test('filtered totals and CSV include matches beyond the visible 50 rows and exclude unrelated rows', () => {
  const b = fixture()
  for (let i = 0; i < 55; i++) b.entries.push({ ...b.entries[1], id: `c${i}`, note: `row-${i}` })
  const filtered = results(entryIndex(validate(b)), { ...cleared, category: 'خوراک' })
  const rows = csv(b, filtered.entries).split('\r\n')
  assert.equal(rows.length, 57)
  assert.ok(rows.at(-1).includes('row-54'))
  assert.ok(rows.slice(1).every(row => row.includes('خوراک')))
  assert.equal(filtered.net, -44_800)
  assert.equal(csv(b).split('\r\n').length, 59)
})
