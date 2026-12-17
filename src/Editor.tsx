import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, Trash2, X } from 'lucide-react'
import { DateField } from './Jalali'
import { useLocale } from './Language'
import { LedgerError, type Message } from './locale.ts'
import {
  balance,
  categories,
  latin,
  parseDate,
  period,
  price,
  removePlan,
  setCap,
  uid,
  validate,
  type Account,
  type Entry,
  type Goal,
  type Kind,
  type Ledger,
  type Plan,
} from './finance.ts'

export type Edit =
  | { type: 'entry'; item?: Entry; draft?: Omit<Entry, 'id'> }
  | { type: 'account'; item?: Account }
  | { type: 'goal'; item?: Goal }
  | { type: 'plan'; item?: Plan }
  | { type: 'budget'; category?: string }
  | { type: 'restore'; data: Ledger; revision?: number; unreadable?: boolean }

export function Amount({
  name,
  label,
  value,
  focus = false,
  masked = false,
  onValue,
}: {
  name: string
  label: string
  value?: number
  focus?: boolean
  masked?: boolean
  onValue?: (value: string) => void
}) {
  const { fmt, group, unit, digits } = useLocale()
  const [rawInput, setInput] = useState(value == null ? '' : fmt(value))
  // Reformat a valid draft on language change without clearing it or repairing malformed input.
  const parsed = price(rawInput)
  const input = Number.isFinite(parsed) && parsed < 1e15 ? fmt(parsed) : rawInput
  const set = (next: string) => {
    setInput(next)
    onValue?.(next)
  }
  return (
    <label>
      {label}
      <div className="amount">
        <input
          autoFocus={focus}
          type={masked ? 'password' : 'text'}
          name={name}
          dir="ltr"
          required
          inputMode="numeric"
          autoComplete="off"
          placeholder={digits(0)}
          value={input}
          onChange={(e) => {
            const el = e.target,
              raw = el.value
            const pos = el.selectionStart ?? raw.length
            const right = latin(raw.slice(pos)).replace(/\D/g, '').length
            // Only regroup separators we inserted ourselves. Pasted amounts must parse as given.
            const event = e.nativeEvent as InputEvent
            const editDigits = event.inputType?.startsWith('delete') ||
              (event.inputType === 'insertText' && /^\d+$/.test(latin(event.data ?? '')))
            const regroup = editDigits && input.includes(group) && fmt(price(input)) === input
            const text = regroup ? raw.replaceAll(group, '') : raw
            if (!text) return set('')
            const amount = price(text)
            if (!Number.isFinite(amount) || amount >= 1e15) return set(raw)
            const grouped = fmt(amount)
            set(grouped)
            let caret = grouped.length,
              remaining = right
            while (caret > 0 && remaining) {
              if (grouped[--caret] !== group) remaining--
            }
            if (event.inputType === 'deleteContentForward' && grouped === input && grouped[caret - 1] === group) caret--
            requestAnimationFrame(() => {
              if (el.value === grouped && document.activeElement === el) el.setSelectionRange(caret, caret)
            })
          }}
        />
        <span>{unit}</span>
      </div>
    </label>
  )
}

function TxFields({ item, book, day }: { item?: Omit<Entry, 'id'>; book: Ledger; day: number }) {
  const { t, types, categoryName, dateText } = useLocale()
  const [kind, select] = useState<Kind>(item?.kind ?? 'expense')
  const [from, setFrom] = useState(item?.account ?? book.accounts[0].id)
  const [to, setTo] = useState(item?.to ?? '')
  const [date, setDate] = useState(() => dateText(item?.date ?? day, true))
  const [chosen, setChosen] = useState(() => item ? { [item.kind]: item.category } : {})
  return (
    <>
      <div className="tabs kind">
        {(Object.keys(types) as Kind[]).map((k) => (
          <button type="button" key={k} disabled={!!item?.payment && k !== 'expense'} aria-pressed={kind === k} onClick={() => select(k)}>
            {types[k]}
          </button>
        ))}
      </div>
      <input type="hidden" name="kind" value={kind} />
      {item?.payment && <small>{t.linked}</small>}
      <Amount name="amount" label={t.amount} value={item?.amount} focus />
      <div className="columns equal">
        <label>
          {kind === 'transfer' ? t.source : t.account}
          <select name="account" value={from} onChange={(e) => {
            const source = e.target.value
            setFrom(source)
            if (source === to) setTo('')
          }}>
            {book.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        {kind === 'transfer' ? (
          <label>
            {t.destination}
            <select name="to" value={to} onChange={(e) => setTo(e.target.value)} required>
              <option value="" disabled>{t.selectDestination}</option>
              {book.accounts
                .filter((a) => a.id !== from)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
        ) : (
          <label>
            {t.category}
            <select
              name="category"
              value={chosen[kind] ?? categories[kind][0]}
              onChange={(e) => setChosen({ ...chosen, [kind]: e.target.value })}
            >
              {categories[kind].map((c) => (
                <option key={c} value={c}>{categoryName(c)}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {kind === 'transfer' && book.accounts.length < 2 && (
        <small>{t.needsAccount}</small>
      )}
      <DateField day={day} label={t.jalaliDate} name="date" value={date} change={setDate} />
      <label>
        {t.note}
        <input
          name="note"
          dir="auto"
          maxLength={180}
          defaultValue={item?.note}
          placeholder={kind === 'expense' ? t.noteExample : t.description}
        />
      </label>
    </>
  )
}

function PlanFields({ item, day }: { item?: Plan; day: number }) {
  const { t, categoryName, dateText, digits } = useLocale()
  const [kind, select] = useState<Plan['kind']>(item?.kind ?? 'debt')
  const [start, setStart] = useState(dateText(item?.start ?? day, true))
  const debt = kind === 'debt' || kind === 'credit'
  return <>
    <label>{t.planType}
      <select name="planKind" value={kind} disabled={!!item} onChange={e => select(e.target.value as Plan['kind'])}>
        {(['debt', 'credit', 'monthly', 'weekly', 'installment'] as const).map(key =>
          <option value={key} key={key}>{t[key]}</option>)}
      </select>
    </label>
    <label>{t.planName}<input name="name" required dir="auto" maxLength={45} defaultValue={item?.name} /></label>
    <Amount name="amount" label={debt ? t.planTotal : t.paymentAmount} value={item?.amount} />
    {debt ? <Amount name="paid" label={t.paid} value={item && 'paid' in item ? item.paid : 0} /> :
      <div className={kind === 'installment' ? 'columns equal' : ''}>
        <label>{t.category}<select name="category" defaultValue={item && 'category' in item ? item.category : undefined}>
          {categories.expense.map(c => <option key={c} value={c}>{categoryName(c)}</option>)}
        </select></label>
        {kind === 'installment' && <label>{t.count}<input name="count" inputMode="numeric" dir="ltr" required
          defaultValue={item?.kind === 'installment' ? digits(item.count) : ''} /></label>}
      </div>}
    <DateField day={day} name="start" label={debt ? t.due : t.firstDue} value={start} change={setStart} />
    <small>{debt ? t.planHint : t.recurringHint}</small>
  </>
}

function upsert<T extends { id: string }>(rows: T[], row: T) {
  return rows.some((r) => r.id === row.id)
    ? rows.map((r) => (r.id === row.id ? row : r))
    : [row, ...rows]
}
export function Editor({
  edit,
  book,
  day,
  close,
  save,
  mask,
}: {
  edit: Edit
  book: Ledger
  day: number
  close: () => void
  save: (b: Ledger, msg: Message) => Promise<void>
  mask: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { t, text: chooseText, fmt, money, monthName, budgetTitle, categoryName, accountsCount, goalsCount, entriesCount, capsCount } = useLocale()
  const [error, fail] = useState<Message | ''>(''),
    [remove, ask] = useState(false),
    [busy, lock] = useState(false)
  const item = 'item' in edit ? edit.item : undefined
  const [p] = useState(() => period(day))
  const category = edit.type === 'budget' ? edit.category : undefined
  const titles = {
    entry: item ? t.editEntry : t.addEntry,
    account: item ? t.editAccount : t.addAccount,
    goal: item ? t.editGoal : t.addGoal,
    plan: item ? t.editPlan : t.newPlan,
    budget: category ? `${chooseText(`سقف هزینهٔ ${category}`, `${categoryName(category)} cap`)} · ${monthName(p)}` : budgetTitle(monthName(p)),
    restore: edit.type === 'restore' && edit.revision ? t.previous : t.restore,
  }
  const title = titles[edit.type]
  const deleteTitle = edit.type === 'plan' ? t.deletePlan : edit.type === 'account' ? t.deleteAccount : edit.type === 'goal' ? t.deleteGoal : t.deleteEntry
  const confirmation = edit.type === 'plan' ? t.confirmPlan : edit.type === 'account' ? t.confirmAccount : edit.type === 'goal' ? t.confirmGoal : t.confirmEntry
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    const field = el.querySelector<HTMLInputElement>('input:not([type=hidden])')
    field?.focus()
    field?.select()
    return () => el.close()
  }, [])
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget)
    const text = (key: string) => String(form.get(key) ?? '').trim()
    const num = (key: string) => {
      const amount = price(text(key))
      if (!Number.isFinite(amount) || amount >= 1e15)
        throw new LedgerError('amountFormat')
      return amount
    }
    const id = item?.id ?? uid(),
      name = text('name')
    let next = { ...book }
    try {
      lock(true)
      fail('')
      if (remove && item) {
        if (edit.type === 'account') {
          if (book.entries.some((e) => e.account === id || e.to === id))
            throw new LedgerError('usedAccount')
          next.accounts = book.accounts.filter((a) => a.id !== id)
        } else if (edit.type === 'entry') next.entries = book.entries.filter((e) => e.id !== id)
        else if (edit.type === 'plan') next = removePlan(book, id)
        else next.goals = book.goals.filter((g) => g.id !== id)
      } else if (edit.type === 'account')
        next.accounts = upsert(book.accounts, { id, name, opening: num('opening') })
      else if (edit.type === 'goal')
        next.goals = upsert(book.goals, { id, name, target: num('target'), saved: num('saved') })
      else if (edit.type === 'plan') {
        const kind = edit.item?.kind ?? text('planKind') as Plan['kind']
        const start = parseDate(text('start'))
        if (!Number.isFinite(start)) throw new LedgerError('invalidDate')
        const common = { id, name, start, amount: num('amount') }
        const category = text('category')
        const plan: Plan = kind === 'debt' || kind === 'credit' ? { ...common, kind, paid: num('paid') } :
          kind === 'installment' ? { ...common, kind, category, count: price(text('count')) } :
          { ...common, kind, category }
        next.plans = upsert(book.plans ?? [], plan)
      } else if (edit.type === 'budget') {
        next = setCap(book, p.key, num('limit'), category)
      } else if (edit.type === 'restore') {
        if (!edit.revision && edit.data.entries.some((e) => e.date > day))
          throw new LedgerError('backupFuture')
        next = edit.data
      }
      else {
        const kind = text('kind') as Kind,
          date = parseDate(text('date'))
        const payment = (edit.item ?? edit.draft)?.payment
        if (date > day) throw new LedgerError('futureDate')
        next.entries = upsert(book.entries, {
          id,
          kind,
          date,
          account: text('account'),
          to: text('to'),
          amount: num('amount'),
          category: kind === 'transfer' ? categories.transfer[0] : text('category'),
          note: text('note'),
          ...(payment && { payment }),
        })
      }
      await save(
        validate(next),
        remove ? 'deleted' : edit.type === 'restore' ? 'restored' : 'saved',
      )
      close()
    } catch (err) {
      fail(err instanceof LedgerError ? err.key : 'saveFailed')
      lock(false)
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialogTitle"
      onCancel={(e) => {
        e.preventDefault()
        if (busy) return
        if (remove) { ask(false); fail('') }
        else close()
      }}
    >
      <form onSubmit={submit} noValidate>
        <div className="between">
          <h2 id="dialogTitle">{remove ? deleteTitle : title}</h2>
          <button type="button" className="icon" onClick={close} disabled={busy} aria-label={t.close}>
            <X />
          </button>
        </div>
        {remove && <p>{confirmation}</p>}
        <fieldset className="draft" hidden={remove} disabled={remove || busy}>
            {edit.type === 'entry' && <TxFields item={edit.item ?? edit.draft} book={book} day={day} />}
            {edit.type === 'plan' && <PlanFields item={edit.item} day={day} />}
            {(edit.type === 'account' || edit.type === 'goal') && (
              <label>
                {edit.type === 'goal' ? t.goalName : t.accountName}
                <input
                  autoFocus
                  name="name"
                  dir="auto"
                  maxLength={45}
                  required
                  defaultValue={edit.item?.name}
                  placeholder={edit.type === 'goal' ? t.goalExample : t.accountExample}
                />
              </label>
            )}
            {edit.type === 'account' && (
              <>
                <Amount name="opening" label={t.opening} value={edit.item?.opening ?? 0} masked={mask && !!edit.item} />
                <small>{t.openingHint}</small>
              </>
            )}
            {edit.type === 'goal' && (
              <>
                <Amount name="target" label={t.target} value={edit.item?.target} />
                <Amount name="saved" label={t.savedAmount} value={edit.item?.saved ?? 0} />
                <small>{t.savedHint}</small>
              </>
            )}
            {edit.type === 'budget' && (
              <>
                <Amount name="limit" label={t.monthlyCap}
                  value={category ? book.categoryLimits?.[p.key]?.[category] : book.limits[p.key]} focus />
                <small>{t.removeCap}</small>
              </>
            )}
            {edit.type === 'restore' && (
              <>
                <div className="columns equal comparison">
                  {[book, edit.data].map((data, i) => (
                    <div key={i} className="panel">
                      <strong>{!i ? t.currentLedger : edit.revision ? `${t.version} ${fmt(edit.revision)}` : t.backupFile}</strong>
                      {!i && edit.unreadable ? <p>{t.unreadable}</p> : <>
                        <p>{accountsCount(data.accounts.length)} · {goalsCount(data.goals.length)}</p>
                        <p>{entriesCount(data.entries.length)}</p>
                        {!!data.plans?.length && <p>{t.planCount} · {fmt(data.plans.length)}</p>}
                        <p>{capsCount(Object.keys(data.limits).length + Object.values(data.categoryLimits ?? {})
                          .reduce((n, caps) => n + Object.keys(caps).length, 0))}</p>
                        <small>{t.totalBalance}</small>
                        <b>{mask ? '••••••••' : money(balance(data, undefined, day))}</b>
                      </>}
                    </div>
                  ))}
                </div>
                <p>{t.replaceHint}</p>
              </>
            )}
        </fieldset>
        {error && (
          <div className="error" role="alert">
            {t[error]}
          </div>
        )}
        <div className="line actions">
          <button type="submit" className={'primary ' + (remove ? 'danger' : '')} disabled={busy}>
            {remove ? <Trash2 /> : <Check />}
            {remove
              ? t.deleteNow
              : edit.type === 'restore'
                ? t.replace
                : item
                  ? t.saveChanges
                  : title}
          </button>
          {item && !remove && (
            <button
              type="button"
              className="icon coral"
              aria-label={t.delete}
              disabled={busy}
              onClick={() => {
                ask(true)
                fail('')
              }}
            >
              <Trash2 />
            </button>
          )}
          {remove && (
            <button
              type="button"
              className="ghost"
              disabled={busy}
              onClick={() => {
                ask(false)
                fail('')
              }}
            >
              {t.back}
            </button>
          )}
        </div>
      </form>
    </dialog>
  )
}
