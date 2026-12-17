import { d2j, j2d, jalaaliMonthLength, isValidJalaaliDate, toJalaali } from 'jalaali-js'
import { latin, LedgerError, locales, type Language, type Message } from './locale.ts'

// Keep the existing v1 date keys and default formatting independent of the active UI.
export { latin }
export const { dateText, digits, fmt, months, types, usageText } = locales.fa
export const categories = {
  expense: [
    'خوراک',
    'رفت‌وآمد',
    'خرید',
    'خانه',
    'قبض و اشتراک',
    'سلامت',
    'تفریح',
    'آموزش',
    'سایر هزینه‌ها',
  ],
  income: ['حقوق', 'پروژه', 'فروش', 'سود', 'هدیه', 'سایر درآمدها'],
  transfer: ['انتقال'],
}
export type Kind = keyof typeof types
export type Entry = {
  id: string
  kind: Kind
  date: number
  account: string
  to: string
  category: string
  amount: number
  note: string
  payment?: { plan: string; index: number }
}
export type Plan = { id: string; name: string; amount: number; start: number } & (
  | { kind: 'debt' | 'credit'; paid: number }
  | { kind: 'monthly' | 'weekly'; category: string }
  | { kind: 'installment'; category: string; count: number }
)
export type Account = { id: string; name: string; opening: number }
export type Goal = { id: string; name: string; target: number; saved: number }
export type Ledger = {
  version: 1
  accounts: Account[]
  entries: Entry[]
  goals: Goal[]
  limits: Record<string, number>
  categoryLimits?: Record<string, Record<string, number>>
  plans?: Plan[]
}
export const empty = (): Ledger => ({ version: 1, accounts: [], entries: [], goals: [], limits: {} })
export const uid = () => crypto.randomUUID()
export const price = (value: string) => {
  const text = latin(value.trim())
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,3}(?:٬\d{3})+)$/.test(text)) return NaN
  const n = Number(text.replace(/[,٬]/g, ''))
  return Number.isSafeInteger(n) ? n : NaN
}
export function today() {
  const { jy, jm, jd } = toJalaali(new Date())
  return j2d(jy, jm, jd)
}
export function period(day: number, offset = 0) {
  const { jy, jm } = d2j(day)
  const index = jy * 12 + jm - 1 + offset
  const year = Math.floor(index / 12),
    month = (index % 12) + 1
  const first = j2d(year, month, 1)
  const last = first + jalaaliMonthLength(year, month) - 1
  return {
    year,
    month,
    first,
    last,
    name: `${months[month - 1]} ${digits(year)}`,
    key: `${year}/${month}`,
  }
}
export function parseDate(value: string) {
  const s = latin(value.trim())
  if (!/^\d{4}[/\-]\d{1,2}[/\-]\d{1,2}$/.test(s)) return NaN
  const [y, m, d] = s.split(/[/\-]/).map(Number)
  return y >= 1200 && y < 1600 && isValidJalaaliDate(y, m, d) ? j2d(y, m, d) : NaN
}
function monthsRemaining(start: number) {
  const { jy, jm } = d2j(start)
  return (1600 - jy) * 12 - jm + 1
}
function occurrenceCount(plan: Plan) {
  if (plan.kind === 'installment') return plan.count
  if (plan.kind === 'weekly') return Math.ceil((j2d(1600, 1, 1) - plan.start) / 7)
  return monthsRemaining(plan.start)
}

// Anchor to the original day so a short Esfand never shifts later installments.
function dueDate(plan: Plan, index: number) {
  if (plan.kind === 'weekly') return plan.start + 7 * index
  const month = period(plan.start, index)
  return Math.min(month.last, month.first + d2j(plan.start).jd - 1)
}

export function schedule(book: Ledger) {
  const paid = new Map<string, Set<number>>()
  for (const { payment } of book.entries) {
    if (!payment) continue
    const indices = paid.get(payment.plan) ?? new Set<number>()
    indices.add(payment.index)
    paid.set(payment.plan, indices)
  }
  return (book.plans ?? []).map(plan => {
    if ('paid' in plan) return { plan, due: plan.paid === plan.amount ? null : plan.start, index: 0, completed: 0 }
    const done = paid.get(plan.id)
    let index = 0
    while (done?.has(index)) index++
    const due = index < occurrenceCount(plan) ? dueDate(plan, index) : null
    return { plan, due, index, completed: done?.size ?? 0 }
  }).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity))
}

export function removePlan(book: Ledger, id: string): Ledger {
  return {
    ...book,
    plans: book.plans?.filter(plan => plan.id !== id),
    entries: book.entries.map(entry => {
      if (entry.payment?.plan !== id) return entry
      const { payment, ...expense } = entry
      return expense
    }),
  }
}
export function change(e: Entry, id?: string) {
  if (!id) return e.kind === 'transfer' ? 0 : e.kind === 'income' ? e.amount : -e.amount
  if (e.account === id) return e.kind === 'income' ? e.amount : -e.amount
  return e.to === id ? e.amount : 0
}
export function balance(book: Ledger, id?: string, end = Infinity) {
  const opening = book.accounts.reduce((s, a) => s + (!id || a.id === id ? a.opening : 0), 0)
  return book.entries.reduce((s, e) => s + (e.date <= end ? change(e, id) : 0), opening)
}
export function flows(rows: readonly Entry[]) {
  let income = 0, spent = 0
  for (const e of rows) {
    if (e.kind === 'income') income += e.amount
    if (e.kind === 'expense') spent += e.amount
  }
  return { income, spent, net: income - spent }
}

function allowance(total: number, reserved: number, spent: number, limit: number, days: number) {
  const available = Math.max(0, total - reserved)
  const left = limit ? Math.max(0, Math.min(available, limit - spent)) : available
  return { available, left, daily: Math.floor(left / days) }
}

export function totals(book: Ledger, day: number, offset = 0) {
  const p = period(day, offset)
  const end = Math.min(day, p.last)
  const rows = book.entries.filter((e) => e.date >= p.first && e.date <= end)
  const { income, spent } = flows(rows)
  const total = balance(book, undefined, end)
  const reserved = book.goals.reduce((s, g) => s + g.saved, 0)
  const limit = book.limits[p.key] ?? 0
  const days = Math.max(1, p.last - Math.max(day, p.first) + 1)
  return {
    ...p,
    rows,
    income,
    spent,
    total,
    reserved,
    limit,
    days,
    ...allowance(total, reserved, spent, limit, days),
  }
}
export function previousMonth(book: Ledger, day: number, offset = 0) {
  const current = period(day, offset)
  const previous = period(day, offset - 1)
  const end = day >= current.last ? previous.last : Math.min(previous.last, previous.first + day - current.first)
  const rows = book.entries.filter(e => e.date >= previous.first && e.date <= end)
  return { ...previous, end, ...flows(rows) }
}
export function trend(book: Ledger, day: number, count: number) {
  const points = Array<number>(count).fill(0)
  const start = day - count + 1
  const opening = balance(book, undefined, start - 1)
  for (const e of book.entries) if (e.date >= start && e.date <= day) points[e.date - start] += change(e)
  let running = opening
  const closing = points.map((n) => (running += n))
  // The first plotted point is already a closing balance, not the start of the range.
  return { points: closing, diff: running - opening }
}
export function history(book: Ledger, day: number, count: number) {
  return trend(book, day, count).points
}

export function capState(spent: number, limit: number) {
  if (!limit) return 'unset'
  if (spent > limit) return 'over'
  if (spent === limit) return 'reached'
  // Compare whole tomans before rounding for display. Both products fit safely below the cap.
  return spent * 5 >= limit * 4 ? 'warning' : 'normal'
}

export function categorySpending(book: Ledger, month: Pick<ReturnType<typeof totals>, 'key' | 'rows'>) {
  const caps = book.categoryLimits?.[month.key]
  const sums = new Map<string, number>()
  for (const e of month.rows) {
    if (e.kind === 'expense') sums.set(e.category, (sums.get(e.category) ?? 0) + e.amount)
  }
  return categories.expense.map((category) => {
    const limit = caps?.[category] ?? 0
    const spent = sums.get(category) ?? 0
    return { category, limit, spent, state: capState(spent, limit) } as const
  })
}

// The sum of all magnitudes bounds every intermediate balance, even after a transfer or edit.
function ledgerMagnitude(book: Ledger) {
  let magnitude = 0
  for (const a of book.accounts) magnitude += a.opening
  for (const e of book.entries) magnitude += e.amount
  for (const g of book.goals) magnitude += g.target
  return magnitude
}

// Scan the ledger once when opening the simulator, not for each typed digit.
export function purchasePlan(book: Ledger, before: ReturnType<typeof totals>) {
  const groups = categorySpending(book, before)
  const magnitude = ledgerMagnitude(book)
  return (amount: number, category: string) => {
    const group = groups.find((row) => row.category === category)
    if (!group || !Number.isSafeInteger(amount) || amount <= 0 || amount >= 1e15) return null
    if (!Number.isSafeInteger(magnitude + amount)) return null
    const total = before.total - amount
    const spent = before.spent + amount
    return {
      total,
      spent,
      ...allowance(total, before.reserved, spent, before.limit, before.days),
      monthState: capState(spent, before.limit),
      categoryLimit: group.limit,
      categorySpent: group.spent + amount,
      categoryState: capState(group.spent + amount, group.limit),
    } as const
  }
}

export function setCap(book: Ledger, key: string, amount: number, category?: string): Ledger {
  if (category === undefined) {
    const limits = { ...book.limits, [key]: amount }
    if (amount === 0) delete limits[key]
    return { ...book, limits }
  }
  const categoryLimits = { ...book.categoryLimits }
  const month = { ...categoryLimits[key], [category]: amount }
  if (amount === 0) delete month[category]
  if (Object.keys(month).length) categoryLimits[key] = month
  else delete categoryLimits[key]
  return { ...book, categoryLimits }
}

function requireValid(condition: unknown, message: Message): asserts condition {
  if (!condition) throw new LedgerError(message)
}
export function validate(raw: unknown): Ledger {
  const book = raw as Ledger
  const badFile = 'badFile'
  requireValid(
    book?.version === 1 &&
      Array.isArray(book.accounts) &&
      Array.isArray(book.entries) &&
      Array.isArray(book.goals) &&
      book.limits &&
      typeof book.limits === 'object' &&
      !Array.isArray(book.limits),
    badFile,
  )
  const ids = new Set<string>()
  const name = (n: string) => typeof n === 'string' && n.trim() && n.length <= 45
  const cash = (n: number, zero = false) => Number.isSafeInteger(n) && n >= (zero ? 0 : 1) && n < 1e15
  requireValid(book.plans === undefined || Array.isArray(book.plans), badFile)
  for (const row of [...book.accounts, ...book.entries, ...book.goals, ...(book.plans ?? [])]) {
    requireValid(
      typeof row?.id === 'string' && /^[\w-]{1,64}$/.test(row.id) && !ids.has(row.id),
      badFile,
    )
    ids.add(row.id)
  }
  const accounts = new Set(book.accounts.map((a) => a.id))
  const validDay = (day: number) => Number.isInteger(day) && day >= j2d(1200, 1, 1) && day < j2d(1600, 1, 1)
  const plans = new Map<string, Plan>()
  const payments = new Set<string>()
  let outstanding = 0
  for (const plan of book.plans ?? []) {
    requireValid(name(plan.name) && cash(plan.amount) && validDay(plan.start), 'invalidPlan')
    if (plan.kind === 'debt' || plan.kind === 'credit') {
      requireValid(cash(plan.paid, true) && plan.paid <= plan.amount && !('category' in plan), 'invalidPlan')
      outstanding += plan.amount - plan.paid
    } else {
      requireValid((plan.kind === 'weekly' || plan.kind === 'monthly' || plan.kind === 'installment') &&
        categories.expense.includes(plan.category) && !('paid' in plan), 'invalidPlan')
      if (plan.kind === 'installment') {
        requireValid(Number.isSafeInteger(plan.count) && plan.count > 0 &&
          plan.count <= monthsRemaining(plan.start) && Number.isSafeInteger(plan.amount * plan.count), 'invalidPlan')
      }
    }
    plans.set(plan.id, plan)
  }
  requireValid(Number.isSafeInteger(outstanding), 'tooLarge')
  const names = new Set<string>()
  for (const a of book.accounts) {
    requireValid(name(a.name) && !names.has(a.name.trim()), 'uniqueAccount')
    names.add(a.name.trim())
    requireValid(cash(a.opening, true), 'invalidOpening')
  }
  for (const e of book.entries) {
    requireValid(
      typeof e.kind === 'string' &&
        Object.hasOwn(types, e.kind) &&
        categories[e.kind].includes(e.category) &&
        typeof e.note === 'string' &&
        e.note.length <= 180,
      badFile,
    )
    requireValid(validDay(e.date), 'invalidDate')
    if (e.payment !== undefined) {
      const plan = plans.get(e.payment?.plan)
      requireValid(plan && 'category' in plan && e.kind === 'expense', 'invalidPlan')
      const { index } = e.payment
      const key = `${plan.id}:${index}`
      requireValid(Number.isSafeInteger(index) && index >= 0 && index < occurrenceCount(plan) &&
        !payments.has(key), 'invalidPlan')
      payments.add(key)
    }
    requireValid(
      accounts.has(e.account) &&
        (e.kind === 'transfer' ? accounts.has(e.to) && e.to !== e.account : e.to === ''),
      'differentAccounts',
    )
    requireValid(cash(e.amount), 'positiveAmount')
  }
  for (const g of book.goals) {
    requireValid(
      name(g.name) && cash(g.target) && cash(g.saved, true) && g.saved <= g.target,
      'invalidGoal',
    )
  }
  const monthKey = /^1[2-5]\d\d\/([1-9]|1[0-2])$/
  const badCap = 'badCap'
  for (const [key, n] of Object.entries(book.limits))
    requireValid(monthKey.test(key) && cash(n), badCap)
  if (book.categoryLimits !== undefined) {
    const isMap = (m: unknown) => m !== null && typeof m === 'object' && !Array.isArray(m)
    requireValid(isMap(book.categoryLimits), badCap)
    for (const [key, caps] of Object.entries(book.categoryLimits)) {
      requireValid(monthKey.test(key) && isMap(caps), badCap)
      for (const [category, n] of Object.entries(caps))
        requireValid(categories.expense.includes(category) && cash(n), badCap)
    }
  }
  requireValid(Number.isSafeInteger(ledgerMagnitude(book)), 'tooLarge')
  return book
}
export function csv(book: Ledger, entries: readonly Entry[] = book.entries) {
  const quote = (s: string) =>
    `"${(/^[\s\u200c\u200f]*[=+@\-]/.test(s) ? "'" : '') + s.replaceAll('"', '""')}"`
  const names = new Map(book.accounts.map((a) => [a.id, a.name]))
  const rows = entries.map((e) => [
    latin(dateText(e.date, true)),
    types[e.kind],
    names.get(e.account) ?? '',
    names.get(e.to) ?? '',
    e.category,
    String(e.amount),
    e.note,
  ])
  return (
    '\uFEFF' +
    [['تاریخ', 'نوع', 'حساب', 'مقصد', 'دسته', 'مبلغ به تومان', 'یادداشت'], ...rows]
      .map((r) => r.map(quote).join(','))
      .join('\r\n')
  )
}
export function sample(day: number, language: Language = 'fa'): Ledger {
  const { text } = locales[language]
  const demo = empty()
  demo.accounts = [
    { id: 'main', name: text('حساب روزمره', 'Everyday account'), opening: 9_300_000 },
    { id: 'card', name: text('کارت دوم', 'Second card'), opening: 6_500_000 },
    { id: 'cash', name: text('کیف پول', 'Wallet'), opening: 1_850_000 },
  ]
  demo.goals = [
    { id: 'goal1', name: text('لپ‌تاپ جدید', 'New laptop'), target: 48_000_000, saved: 18_000_000 },
    { id: 'goal2', name: text('سفر به شیراز', 'Trip to Shiraz'), target: 12_000_000, saved: 7_800_000 },
  ]
  demo.limits[period(day).key] = 28_000_000
  function add(ago: number, amount: number, category: string, note: string, account = 'main') {
    const kind = categories.income.includes(category) ? 'income' : 'expense'
    demo.entries.push({
      id: `e${demo.entries.length}`,
      date: day - ago,
      amount,
      kind,
      note,
      account,
      category,
      to: '',
    })
  }
  add(0, 285000, 'خوراک', text('کافه سپید', 'Sepid Café'))
  add(1, 7800000, 'پروژه', text('طراحی رابط کاربری', 'UI design'), 'card')
  add(2, 120000, 'رفت‌وآمد', text('تاکسی اینترنتی', 'Taxi ride'), 'cash')
  add(3, 1230000, 'خرید', text('خرید هفتگی', 'Weekly shopping'))
  add(4, 450000, 'قبض و اشتراک', text('اینترنت خانگی', 'Home internet'))
  add(6, 3950000, 'فروش', text('فروش دوربین', 'Camera sale'), 'card')
  add(7, 2850000, 'آموزش', text('دورهٔ طراحی', 'Design course'))
  add(8, 640000, 'خوراک', text('رستوران', 'Restaurant'))
  add(10, 5800000, 'پروژه', text('توسعهٔ وب', 'Web development'))
  add(11, 870000, 'تفریح', text('سینما و تفریح', 'Movie night'))
  add(12, 6500000, 'خانه', text('اجارهٔ خانه', 'Apartment rent'))
  add(13, 24600000, 'حقوق', text('واریز حقوق', 'Salary deposit'))
  add(15, 980000, 'سلامت', text('داروخانه', 'Pharmacy'))
  add(17, 2275000, 'خرید', text('لباس', 'Clothing'), 'card')
  add(18, 3500000, 'پروژه', text('تصویرسازی', 'Illustration'))
  add(20, 980000, 'خوراک', text('سوپرمارکت', 'Groceries'))
  add(23, 3250000, 'خرید', text('خرید میز کار', 'Office desk'))
  add(25, 7800000, 'پروژه', text('طراحی محصول', 'Product design'))
  add(27, 1100000, 'رفت‌وآمد', text('سفر بین‌شهری', 'Intercity travel'))
  for (let i = 1; i <= 5; i++) {
    const ago = day - period(day, -i).first
    add(ago, 17_000_000 + i * 1500000, 'حقوق', text('حقوق ماهانه', 'Monthly salary'))
    add(ago - 6, 8_000_000, 'خانه', text('اجاره', 'Rent'))
    add(ago - 13, 10_000_000 + (i % 3) * 2000000, 'خرید', text('خرید ماهانه', 'Monthly shopping'))
  }
  return validate(demo)
}

// Only substitute unedited seed text in the disposable demo. Never run this on a personal ledger.
export function demoView(demo: Ledger, day: number, from: Language, to: Language): Ledger {
  if (from === to) return demo
  const source = sample(day, from)
  const target = sample(day, to)
  function translate<T extends { id: string }>(rows: T[], before: T[], after: T[], field: keyof T) {
    const matches = new Map(before.map((row, i) => [row.id, i]))
    return rows.map((row) => {
      const i = matches.get(row.id)
      if (i === undefined || row[field] !== before[i][field]) return row
      return { ...row, [field]: after[i][field] }
    })
  }
  const accounts = translate(demo.accounts, source.accounts, target.accounts, 'name')
  return {
    ...demo,
    accounts: new Set(accounts.map((a) => a.name)).size === accounts.length ? accounts : demo.accounts,
    goals: translate(demo.goals, source.goals, target.goals, 'name'),
    entries: translate(demo.entries, source.entries, target.entries, 'note'),
  }
}
