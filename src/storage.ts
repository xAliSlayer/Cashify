import { invoke, isTauri } from '@tauri-apps/api/core'
import { csv, empty, validate, type Entry, type Ledger } from './finance.ts'
import { LedgerError } from './locale.ts'

type Snapshot = { document: string; revision: number }
type Preview = Snapshot & { previous?: Snapshot[] }
const key = 'cashify.preview.v1'
export const maxBytes = 32 * 1024 * 1024
function local(): Preview | null {
  const raw = localStorage.getItem(key)
  if (raw === null) return null
  const saved: Preview = JSON.parse(raw)
  if (!Number.isSafeInteger(saved?.revision) || saved.revision < 1 || typeof saved.document !== 'string')
    throw new Error('Invalid preview snapshot')
  return saved
}
function snapshots() {
  const head = local()
  if (!head) return []
  const { revision, document, previous = [] } = head
  return [{ revision, document }, ...previous.slice(0, 2)]
}

export async function listRevisions() {
  const ids = isTauri()
    ? await invoke<number[]>('list_revisions')
    : snapshots().map((s) => s.revision)
  if (ids.length > 3 || ids.some((id, i) => !Number.isSafeInteger(id) || id < 1 || (i > 0 && id >= ids[i - 1])))
    throw new Error('Invalid revision list')
  return ids
}

export class UnreadableSnapshot extends Error {
  revision: number
  constructor(revision: number) {
    super('Invalid ledger document')
    this.revision = revision
  }
}

export async function loadBook(revision: number | null = null) {
  const snapshot = isTauri()
    ? await invoke<Snapshot | null>('load', { revision })
    : revision === null ? local() : snapshots().find((s) => s.revision === revision)
  if (revision !== null && snapshot?.revision !== revision) throw new LedgerError('conflict')
  if (!snapshot) return { book: empty(), revision: 0 }
  if (!Number.isSafeInteger(snapshot.revision) || snapshot.revision < 1) throw new LedgerError('conflict')
  try {
    return { book: validate(JSON.parse(snapshot.document)), revision: snapshot.revision }
  } catch {
    throw new UnreadableSnapshot(snapshot.revision)
  }
}

export async function readBackup(source: Blob, day: number) {
  if (source.size > maxBytes) throw new Error('Oversized backup')
  const text = new TextDecoder('utf-8', { fatal: true }).decode(await source.arrayBuffer())
  const data = validate(JSON.parse(text))
  if (data.entries.some((e) => e.date > day)) throw new LedgerError('backupFuture')
  return data
}

function savePreview(document: string, revision: number) {
  const history = snapshots()
  if ((history[0]?.revision ?? 0) !== revision) return -1
  const next = revision + 1
  // One write keeps the preview and its two recovery points together even on quota failure.
  localStorage.setItem(key, JSON.stringify({ document, revision: next, previous: history.slice(0, 2) }))
  return next
}

export async function saveBook(book: Ledger, revision: number) {
  const document = JSON.stringify(validate(book))
  if (new Blob([document]).size > maxBytes)
    throw new LedgerError('sizeLimit')
  let next: number
  try {
    if (isTauri()) next = await invoke<number>('save', { revision, document })
    else if (globalThis.navigator?.locks)
      // A synchronous throw can strand the Web Lock in Node. Reject the callback promise instead.
      next = await navigator.locks.request(key, async () => savePreview(document, revision))
    else next = savePreview(document, revision)
  } catch {
    throw new LedgerError('saveFailed')
  }
  if (next !== revision + 1) throw new LedgerError('conflict')
  return next
}
export async function exportBook(book: Ledger, entries?: readonly Entry[]) {
  const table = entries !== undefined
  const data = table ? csv(book, entries) : JSON.stringify(book)
  if (isTauri()) return invoke<boolean>('export_file', { csv: table, data })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([data], { type: table ? 'text/csv;charset=utf-8' : 'application/json' }),
  )
  link.download = table ? 'Cashify.csv' : 'Cashify.backup.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  return true
}
