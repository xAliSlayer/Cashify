import { dateText, flows, latin, parseDate, types, type Kind, type Ledger } from './finance.ts'
import { locales } from './locale.ts'

export type Filters = {
  query: string
  kind: Kind | ''
  category: string
  account: string
  month: string
  from: string
  until: string
}
export const cleared: Filters = {
  query: '', kind: '', category: '', account: '', month: '', from: '', until: '',
}

const normalize = (s: string) =>
  latin(s).toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\s٬,\u200c]/g, '')

export function entryIndex(book: Ledger, recentThrough?: number) {
  const names = new Map(book.accounts.map((a) => [a.id, a.name]))
  const months = new Set<string>()
  const ordered = recentThrough === undefined ? [...book.entries] : book.entries.filter(e => e.date <= recentThrough)
  ordered.sort((a, b) => b.date - a.date)
  const rows = (recentThrough === undefined ? ordered : ordered.slice(0, 5)).map((entry) => {
    const date = dateText(entry.date, true)
    const month = date.slice(0, 7)
    months.add(month)
    const search = normalize([
      entry.note, entry.amount, entry.category, types[entry.kind], names.get(entry.account),
      names.get(entry.to), date, locales.en.types[entry.kind], locales.en.categoryName(entry.category),
    ].join('|'))
    return { entry, month, search }
  })
  return { names, rows, months: [...months] }
}

export function results(index: ReturnType<typeof entryIndex>, filters: Filters) {
  const { kind, category, account, from, until } = filters
  const start = from.trim() ? parseDate(from) : -Infinity
  const end = until.trim() ? parseDate(until) : Infinity
  const invalid = Number.isNaN(start) || Number.isNaN(end) ? 'date' : start > end ? 'order' : null
  // The last entry for the selected month may have just been deleted or moved.
  const month = index.months.includes(filters.month) ? filters.month : ''
  const queryDay = parseDate(filters.query)
  const query = normalize(Number.isNaN(queryDay) ? filters.query : dateText(queryDay, true))
  const entries = invalid ? [] : index.rows.filter(({ entry: e, month: m, search }) =>
    (!kind || e.kind === kind) && (!category || e.category === category) &&
    (!account || e.account === account || e.to === account) && (!month || m === month) &&
    e.date >= start && e.date <= end && (!query || search.includes(query)),
  ).map((row) => row.entry)
  return { entries, invalid, month, ...flows(entries) }
}
