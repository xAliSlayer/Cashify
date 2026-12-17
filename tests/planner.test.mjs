import test from 'node:test'
import assert from 'node:assert/strict'
import { balance, empty, parseDate, previousMonth, removePlan, schedule, totals, validate } from '../src/finance.ts'
import { entryIndex } from '../src/filters.ts'
import { readBackup } from '../src/storage.ts'

const start = parseDate('1404/11/30')
const plan = { id: 'rent', kind: 'installment', start, name: 'Rent', category: 'خانه', amount: 400, count: 3 }
const payment = index => ({ id: `e${index}`, date: start, amount: 400, kind: 'expense', category: 'خانه',
  account: 'a', to: '', note: '', payment: { plan: 'rent', index } })
const book = { ...empty(), accounts: [{ id: 'a', name: 'Card', opening: 5000 }], plans: [plan] }
const withPayments = (...indices) => validate({ ...book, entries: indices.map(payment) })

test('installments clamp to Esfand and return to their original day after Nowruz', () => {
  assert.equal(schedule(withPayments())[0].due, start)
  assert.equal(schedule(withPayments(0))[0].due, parseDate('1404/12/29'))
  assert.equal(schedule(withPayments(0, 1))[0].due, parseDate('1405/01/30'))
  assert.equal(schedule(withPayments(0, 1, 2))[0].due, null)
  assert.equal(schedule(withPayments(0, 2))[0].due, parseDate('1404/12/29'))
  assert.equal(schedule(withPayments(0, 2))[0].completed, 2)
})

test('weekly and monthly expenses advance only on saved payments and keep overdue dates', () => {
  for (const [kind, expected] of [['weekly', '1404/12/07'], ['monthly', '1404/12/29']]) {
    const b = validate({ ...withPayments(0), plans: [{ ...plan, kind }] })
    assert.equal(schedule(b)[0].due, parseDate(expected))
    assert.equal(totals(b, parseDate('1405/09/01')).total, 4600)
    assert.equal(b.entries.length, 1)
  }
})

test('settlements and future reminders survive backups without affecting cash or allowance', async () => {
  const debt = { id: 'd', name: 'D', start, kind: 'debt', amount: 500, paid: 500 }
  const b = { ...book, plans: [debt, { ...debt, kind: 'credit', id: 'c', paid: 100, start: start + 2 }] }
  const restored = await readBackup(new Blob([JSON.stringify(b)]), start)
  assert.deepEqual(restored, b)
  assert.deepEqual(schedule(restored).map(row => row.due), [start + 2, null])
  assert.deepEqual(totals(b, start), totals({ ...b, plans: [] }, start))
})

test('deleting a plan keeps booked expenses and disconnects only its own payments', () => {
  const b = withPayments(0, 1)
  const result = validate(removePlan(b, 'rent'))
  assert.equal(balance(result), 4200)
  assert.equal(result.entries.length, 2)
  assert.ok(result.entries.every(e => !e.payment))
  assert.equal(schedule(b)[0].completed, 2)
})

test('invalid plans, duplicate payments and orphaned transactions cannot be saved', () => {
  for (const invalid of [null, {}, { ...plan, count: 0 }, { ...plan, count: 1.5 }, { ...plan, amount: -1 },
    { ...plan, start: NaN }, { ...plan, id: 'a' }, { ...plan, category: 'حقوق' }, { ...plan, kind: 'other' },
    { ...plan, start: parseDate('1599/12/01') }, { kind: 'debt', id: 'd', start, name: 'D', amount: 10, paid: 11 }])
    assert.throws(() => validate({ ...book, plans: [invalid] }))
  for (const entry of [{ ...payment(0), id: 'another' }, payment(3), payment(-1), { ...payment(1), payment: null },
    { ...payment(1), payment: { plan: 'missing', index: 0 } }, { ...payment(1), kind: 'income', category: 'حقوق' }])
    assert.throws(() => validate({ ...book, entries: [payment(0), entry] }))
})

test('comparison uses matching elapsed days or full closed months, excluding transfers', () => {
  const rows = ['1404/12/01', '1404/12/02', '1404/12/29', '1405/01/01'].map((date, i) =>
    ({ ...payment(i), payment: undefined, date: parseDate(date) }))
  const transfer = { ...rows[0], kind: 'transfer', category: 'انتقال', id: 'move', to: 'b' }
  const b = validate({ ...book, accounts: [...book.accounts, { id: 'b', name: 'Cash', opening: 0 }], entries: [...rows, transfer] })
  assert.equal(previousMonth(b, parseDate('1405/01/01')).spent, 400)
  assert.equal(previousMonth(b, parseDate('1405/01/02')).spent, 800)
  assert.equal(previousMonth(b, parseDate('1405/01/31')).spent, 1200)
  assert.equal(previousMonth(b, parseDate('1405/02/01'), -1).spent, 1200)
})

test('a clock rollback filters recent entries before the five-item cutoff and keeps full history', () => {
  const b = { ...book, entries: Array.from({ length: 12 }, (_, i) => ({ ...payment(i), payment: undefined, date: start + i })) }
  assert.deepEqual(entryIndex(b, start + 5).rows.map(r => r.entry.id), ['e5', 'e4', 'e3', 'e2', 'e1'])
  assert.equal(entryIndex(b).rows.length, 12)
})
