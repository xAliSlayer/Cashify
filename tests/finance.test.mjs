import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  empty,
  balance,
  dateText,
  history,
  totals,
  parseDate,
  period,
  price,
  sample,
  validate,
  csv,
} from '../src/finance.ts'

const day = parseDate('۱۴۰۵/۹/۲۳')
const account = (id, opening) => ({ id, name: id, opening })
function ledger() {
  const b = empty()
  b.accounts = [account('a', 5_000_000), account('b', 4_000_000)]
  b.entries = [
    {
      id: 'tx1',
      kind: 'transfer',
      amount: 300000,
      account: 'a',
      to: 'b',
      category: 'انتقال',
      date: day,
      note: '',
    },
    {
      id: 'tx2',
      kind: 'expense',
      amount: 720000,
      account: 'b',
      to: '',
      category: 'خرید',
      date: day - 1,
      note: 'خرید ماهانه',
    },
    {
      id: 'tx3',
      kind: 'income',
      amount: 1500000,
      account: 'a',
      to: '',
      category: 'پروژه',
      date: day - 7,
      note: '',
    },
  ]
  return validate(b)
}
test('an internal transfer moves money only between its accounts', () => {
  const b = ledger()
  assert.equal(balance(b, 'a'), 6_200_000)
  assert.equal(balance(b, 'b'), 3_580_000)
  const { income, spent, total } = totals(b, day)
  assert.deepEqual([income, spent, total], [1_500_000, 720_000, 9_780_000])
  assert.deepEqual(history(b, day, 3), [10_500_000, 9_780_000, 9_780_000])
})
test('daily share respects liquidity after savings, budget and overspending', () => {
  const b = ledger()
  b.goals = [{ id: 'reserve', target: 10000000, saved: 9_000_000, name: 'سفر' }]
  b.limits['1405/9'] = 2_000_000
  assert.equal(totals(b, day).daily, 97_500)
  b.limits['1405/9'] = 1_000_001
  assert.equal(totals(b, day).daily, 35_000)
  b.limits['1405/9'] = 500_000
  assert.equal(totals(b, day).daily, 0)
  assert.equal(balance(b), 9_780_000)
})
test('Jalali year transition, leap day and month filters', () => {
  const d = parseDate('۱۴۰۳/۱۲/۳۰')
  assert.equal(dateText(d + 1, true), '۱۴۰۴/۰۱/۰۱')
  assert.ok(Number.isNaN(parseDate('1404/12/30')))
  assert.equal(period(d + 1, -1).last, d)
  const b = ledger()
  b.entries[2].date = period(day).first - 1
  assert.equal(totals(b, day).income, 0)
  assert.equal(totals(b, day, -1).income, 1500000)
})
test('integer amounts accept local digits without rounding or interpreting decimals as separators', () => {
  assert.equal(price('۱۲٬۳۴۵٬۰۰۰'), 12345000)
  assert.equal(price('١٢٣,٠٠٠'), 123000)
  for (const s of ['12,23', '4.12', '1e5', '-7', '۹۰۰۷۱۹۹۲۵۴۷۴۰۹۹۳', '۵٫۹', ''])
    assert.ok(Number.isNaN(price(s)))
})
test('invalid imports cannot introduce duplicate IDs, orphan payments or invalid transfers', () => {
  const b = ledger()
  b.entries[0].to = 'a'
  assert.throws(() => validate(b))
  b.entries[0].to = 'z'
  assert.throws(() => validate(b))
  b.entries[0].to = 'b'
  b.accounts[1].id = 'a'
  assert.throws(() => validate(b))
  const book = sample(day)
  assert.deepEqual(validate(JSON.parse(JSON.stringify(book))), book)
})
test('CSV quotes multiline notes and prevents spreadsheet formula evaluation', () => {
  const b = ledger()
  b.entries[0].note = '=SUM(1,2)'
  b.entries[1].note = 'خط ۱\n"خط ۲"'
  assert.ok(csv(b).includes(`"'=SUM(1,2)"`))
  assert.ok(csv(b).includes('"خط ۱\n""خط ۲"""'))
})
