import test from 'node:test'
import assert from 'node:assert/strict'
import { empty, parseDate, sample, setCap } from '../src/finance.ts'
import { exportBook, listRevisions, loadBook, maxBytes, readBackup, saveBook, UnreadableSnapshot } from '../src/storage.ts'

const day = parseDate('1405/9/24')
const snapshot = (revision, book) => ({ revision, document: JSON.stringify(book) })

function preview(t, data) {
  let raw = JSON.stringify(data)
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const storage = {
    getItem: () => raw,
    setItem: (_, value) => { raw = value },
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
  return storage
}

test('old UTF-8 backups load; invalid, oversized and future-dated files are rejected', async () => {
  const b = sample(day)
  delete b.categoryLimits
  assert.deepEqual(await readBackup(new Blob(['\uFEFF', JSON.stringify(b)]), day), b)
  await assert.rejects(readBackup(new Blob([JSON.stringify(b)]), day - 1), e => e.key === 'backupFuture')
  await assert.rejects(readBackup(new Blob(['{}']), day))
  await assert.rejects(readBackup(new Blob([new Uint8Array([0xff])]), day))
  await assert.rejects(readBackup({ size: maxBytes + 1 }, day), /Oversized/)
})

test('legacy preview keeps two recovery points, recovery is reversible, and stale saves fail', async t => {
  const old = sample(day)
  preview(t, snapshot(4, old))
  assert.deepEqual(await listRevisions(), [4])
  assert.equal(await saveBook(setCap(old, '1405/9', 320, 'خوراک'), 4), 5)
  assert.equal(await saveBook(empty(), 5), 6)
  assert.deepEqual(await listRevisions(), [6, 5, 4])
  const prior = await loadBook(4)
  assert.deepEqual(prior.book, old)
  assert.deepEqual((await loadBook()).book, empty())
  assert.equal(await saveBook(prior.book, 6), 7)
  assert.deepEqual(await listRevisions(), [7, 6, 5])
  assert.deepEqual((await loadBook(6)).book, empty())
  await assert.rejects(loadBook(4))
  await assert.rejects(saveBook(empty(), 6))
  assert.deepEqual((await loadBook()).book, old)
})

test('quota failure preserves both snapshots and releases the lock for a retry', { timeout: 4000 }, async t => {
  const storage = preview(t, { ...snapshot(2, sample(day)), previous: [snapshot(1, empty())] })
  const before = storage.getItem()
  const write = storage.setItem
  storage.setItem = () => { throw new Error('Quota exceeded') }
  await assert.rejects(saveBook(empty(), 2))
  assert.equal(storage.getItem(), before)
  storage.setItem = write
  assert.equal(await saveBook(empty(), 2), 3)
  assert.deepEqual(await listRevisions(), [3, 2, 1])
})

test('an unreadable current document exposes only its known revision for explicit recovery', async t => {
  preview(t, { ...snapshot(3, {}), previous: [snapshot(2, sample(day))] })
  await assert.rejects(loadBook(), e => e instanceof UnreadableSnapshot && e.revision === 3)
  const good = await loadBook(2)
  assert.equal(await saveBook(good.book, 3), 4)
  assert.deepEqual((await loadBook()).book, sample(day))
})

test('desktop IPC requests the exact revision and sends filtered CSV separately from full JSON', async t => {
  const book = sample(day)
  const calls = []
  globalThis.isTauri = true
  globalThis.window = { __TAURI_INTERNALS__: { invoke: (cmd, args) => {
    calls.push([cmd, args])
    if (cmd === 'list_revisions') return [5, 4, 3]
    if (cmd === 'load') return snapshot(args.revision ?? 5, book)
    if (cmd === 'save') return -1
    if (cmd === 'export_file') return false
    throw new Error(cmd)
  } } }
  t.after(() => { delete globalThis.isTauri; delete globalThis.window })
  assert.deepEqual(await listRevisions(), [5, 4, 3])
  assert.equal((await loadBook()).revision, 5)
  assert.equal((await loadBook(3)).revision, 3)
  await assert.rejects(saveBook(book, 4), /پنجره/)
  assert.equal(await exportBook(book, book.entries.slice(0, 1)), false)
  assert.equal(await exportBook(book), false)
  assert.deepEqual(calls.slice(1, 3), [['load', { revision: null }], ['load', { revision: 3 }]])
  assert.equal(calls[4][1].csv, true)
  assert.equal(calls[4][1].data.split('\r\n').length, 2)
  assert.equal(calls[5][1].csv, false)
  assert.deepEqual(JSON.parse(calls[5][1].data), book)
})
