import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRightLeft,
  ArrowDownRight,
  BriefcaseBusiness,
  CalendarDays,
  CalendarClock,
  CarFront,
  ChartSpline,
  Check,
  ChevronLeft,
  Coffee,
  DatabaseBackup,
  Download,
  FileDown,
  House,
  Landmark,
  LayoutDashboard,
  Monitor,
  Orbit,
  Pause,
  Pencil,
  PiggyBank,
  Play,
  Plus,
  ReceiptText,
  Repeat2,
  Search,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Target,
  Upload,
  WalletCards,
  X,
} from 'lucide-react'
import '@fontsource-variable/vazirmatn'
import './style.css'
import {
  balance,
  categories,
  demoView,
  empty,
  sample,
  schedule,
  today,
  totals,
  type Ledger,
  type Entry,
} from './finance.ts'
import { cleared, entryIndex, results, type Filters } from './filters.ts'
import { presetRange, presets, type Preset } from './calendar.ts'
import { LanguageGate, LanguageSwitch, motionPreference, preference, useLocale } from './Language'
import { LedgerError, type Language, type Message } from './locale.ts'
import { DateField } from './Jalali'
import { Budget, CategoryCaps, Hero, Money, Planet, Reports, Trend } from './visuals'
import { Editor, type Edit } from './Editor'
import { Planner, Reminders } from './Planner'
import { exportBook, listRevisions, loadBook, readBackup, saveBook, UnreadableSnapshot } from './storage'
import mark from '../brand.svg'

const nav = [
  ['overview', LayoutDashboard],
  ['transactions', ArrowRightLeft],
  ['accounts', WalletCards],
  ['budgets', Target],
  ['reports', ChartSpline],
  ['plans', CalendarClock],
  ['settings', Settings2],
] as const
const icons: Record<string, typeof Coffee> = {
  خوراک: Coffee,
  رفت‌وآمد: CarFront,
  خانه: House,
  سلامت: Stethoscope,
  خرید: ShoppingBag,
  حقوق: Landmark,
  پروژه: BriefcaseBusiness,
  انتقال: ArrowRightLeft,
  آموزش: Monitor,
}
function Entries({
  book,
  day,
  initial,
  output,
  edit,
  more,
  add,
}: {
  book: Ledger
  day: number
  initial?: Filters
  output?: (entries: readonly Entry[]) => void
  edit: (e: Edit) => void
  more: () => void
  add: () => void
}) {
  const { t, types, fmt, digits, dateText, categoryName, en } = useLocale()
  const all = initial !== undefined
  const [filters, setFilters] = useState(initial ?? cleared)
  const [preset, setPreset] = useState<Preset | null>(null)
  const applied = useMemo(() => preset ? { ...filters, ...presetRange(day, preset) } : filters, [day, filters, preset])
  const [limit, expand] = useState(50)
  const index = useMemo(() => entryIndex(book, all ? undefined : day), [book, all, day])
  const { names, months } = index
  const { entries: items, month, invalid, income, spent, net } = useMemo(
    () => results(index, applied), [index, applied],
  )
  useEffect(() => {
    if (month !== filters.month) setFilters((f) => ({ ...f, month }))
  }, [month, filters.month])
  const change = (patch: Partial<Filters>) => {
    if ('month' in patch || 'from' in patch || 'until' in patch) setPreset(null)
    setFilters({ ...applied, ...patch })
    expand(50)
  }
  const choices = filters.kind ? categories[filters.kind] : Object.values(categories).flat()
  return (
    <section className="panel block entries">
      <div className="between">
        <h2>{all ? `${t.transactions} (${fmt(items.length)})` : t.recent}</h2>
        {all && (
          <div className="line">
            <button className="link reset" disabled={!Object.values(applied).some(Boolean)} onClick={() => change(cleared)}>
              <X /> {t.reset}
            </button>
            {output && <button className="ghost" disabled={!items.length} onClick={() => output(items)}>
              <FileDown /> {t.exportCsv}
            </button>}
          </div>
        )}
        {!all && (
          <button className="link" onClick={more}>
            {t.viewAll} <ChevronLeft />
          </button>
        )}
      </div>
      {all && (
        <>
          <div className="filters">
          <div className="search">
            <Search />
            <input
              type="search"
              value={filters.query}
              aria-label={t.search}
              placeholder={t.search}
              onChange={(e) => change({ query: e.target.value })}
            />
          </div>
          <select aria-label={t.type} value={filters.kind} onChange={(e) => {
            const kind = e.target.value as Filters['kind']
            change({ kind, category: kind && !categories[kind].includes(filters.category) ? '' : filters.category })
          }}>
            <option value="">{t.allTypes}</option>
            {Object.entries(types).map(([key, n]) => (
              <option key={key} value={key}>
                {n}
              </option>
            ))}
          </select>
          <select aria-label={t.filterAccount} value={filters.account} onChange={(e) => change({ account: e.target.value })}>
            <option value="">{t.allAccounts}</option>
            {book.accounts.map((a) => (
              <option value={a.id} key={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select aria-label={t.category} value={filters.category} onChange={(e) => change({ category: e.target.value })}>
            <option value="">{t.allCategories}</option>
            {choices.map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}
          </select>
          <select aria-label={t.filterMonth} value={month} onChange={(e) => change({ month: e.target.value, from: '', until: '' })}>
            <option value="">{t.allMonths}</option>
            {months.map((k) => (
              <option key={k} value={k}>{digits(k)}</option>
            ))}
          </select>
          {(['from', 'until'] as const).map((key) => (
            <DateField key={key} day={day} name={key} label={t[key]}
              value={applied[key]} invalid={!!invalid} change={(value) => change({ [key]: value, month: '' })} />
          ))}
          </div>
          <div className="tabs presets" role="group" aria-label={t.range}>
            {presets.map((key) => (
              <button key={key} aria-pressed={preset === key} onClick={() => {
                change({ month: '', from: '', until: '' })
                setPreset(preset === key ? null : key)
              }}>{t[key]}</button>
            ))}
          </div>
          {invalid ? (
            <div className="error" role="alert">
              {invalid === 'order' ? t.dateOrder : t.invalidDate}
            </div>
          ) : (
            <div className="filtered" aria-live="polite">
              <div className="green"><small>{types.income}</small><Money n={income} /></div>
              <div className="coral"><small>{t.expenses}</small><Money n={spent} /></div>
              <div className={net < 0 ? 'coral' : 'green'}><small>{t.net}</small><Money n={net} signed /></div>
            </div>
          )}
        </>
      )}
      {!invalid && !items.length && (
        <div className="blank">
          <ReceiptText />
          <p>{book.entries.length ? t.noMatches : t.noEntries}</p>
          {!book.entries.length && (
            <button className="ghost" onClick={add}>
              {book.accounts.length ? t.addEntry : t.addAccount}
            </button>
          )}
        </div>
      )}
      {items.slice(0, limit).map((e) => {
        const Icon = icons[e.category] ?? (e.kind === 'income' ? ArrowDownRight : ReceiptText)
        return (
          <div className="entry-row" key={e.id}>
          <button
            className={'entry ' + e.kind}
            onClick={() => edit({ type: 'entry', item: e })}
          >
            <span className="stamp">
              <Icon />
            </span>
            <span className="crop">
              <b dir="auto">{e.note || categoryName(e.category)}</b>
              <small>
                <bdi>{names.get(e.account)}</bdi>
                {e.to ? <>{en ? ' → ' : ' ← '}<bdi>{names.get(e.to)}</bdi></> : e.note ? ' · ' + categoryName(e.category) : ''}
              </small>
            </span>
            <small>
              {e.date === day ? t.today : e.date === day - 1 ? t.yesterday : dateText(e.date, all)}
            </small>
            <Money n={e.kind === 'expense' ? -e.amount : e.amount} signed={e.kind === 'income'} />
            <ChevronLeft size={15} />
          </button>
          {all && <button className="link repeat" onClick={() => edit({ type: 'entry', draft: { ...e, date: day, payment: undefined } })}>
            <Repeat2 /> {t.repeat}
          </button>}
          </div>
        )
      })}
      {items.length > limit && (
        <button className="link" onClick={() => expand(limit + 50)}>
          {t.showMore}
        </button>
      )}
    </section>
  )
}

function Goals({ book, edit, more }: { book: Ledger; edit: (e: Edit) => void; more?: () => void }) {
  const { t, percent, progress } = useLocale()
  return (
    <section className="panel block goals">
      <div className="between">
        <h2>{t.goals}</h2>
        <button className="icon" onClick={() => edit({ type: 'goal' })} aria-label={t.addGoal}>
          <Plus />
        </button>
      </div>
      {!book.goals.length && (
        <div className="blank">
          <PiggyBank />
          <p>{t.goalPrompt}</p>
          <button className="ghost" onClick={() => edit({ type: 'goal' })}>
            {t.createGoal}
          </button>
        </div>
      )}
      {book.goals.slice(0, more ? 2 : undefined).map((g) => (
        <button className="goal" key={g.id} onClick={() => edit({ type: 'goal', item: g })}>
          <div className="between">
            <strong dir="auto">{g.name}</strong>
            <span>{percent(Math.floor((g.saved * 100) / g.target))}</span>
          </div>
          <progress value={g.saved} max={g.target} />
          <div>
            <small>
              {progress(g.saved, g.target)}
            </small>
          </div>
        </button>
      ))}
      {more && book.goals.length > 2 && (
        <button className="link" onClick={more}>
          {t.allGoals} <ChevronLeft />
        </button>
      )}
    </section>
  )
}

function PreviousVersions({ revision, preview }: {
  revision: number
  preview: (id: number) => void
}) {
  const [ids, setIds] = useState<number[]>([])
  const { t, fmt } = useLocale()
  const [error, fail] = useState<Message | ''>('')
  useEffect(() => {
    let active = true
    listRevisions().then((revisions) => {
      if (!active) return
      if ((revisions[0] ?? 0) !== revision) {
        fail('conflict')
      } else setIds(revisions.slice(1))
    }).catch(() => {
      if (active) fail('versionsFailed')
    })
    return () => { active = false }
  }, [revision])
  return (
    <section className="panel block settings previous">
      <h2>{t.previous}</h2>
      {error ? <p role="alert" className="coral">{t[error]}</p> : ids.length ? (
        <>
          <p>{t.previousHint}</p>
          <div className="line wrap">
            {ids.map(id => (
              <button key={id} className="ghost" onClick={() => preview(id)}>
                <DatabaseBackup /> {t.version} {fmt(id)}
              </button>
            ))}
          </div>
        </>
      ) : <p>{t.noVersions}</p>}
    </section>
  )
}

const maskKey = 'cashify.mask'
const motionKey = 'cashify.motion'

function App() {
  const { t, language, dateText, digits, money, text } = useLocale()
  const [personal, update] = useState<Awaited<ReturnType<typeof loadBook>>>()
  const [broken, setBroken] = useState(false)
  const [mask, setMask] = useState(() => preference(maskKey) === 'on')
  const [initial, setInitial] = useState(cleared)
  const pending = useRef(0)
  const [day, setDay] = useState(today)
  const [demo, setDemo] = useState<{ book: Ledger; language: Language; day: number } | null>(null)
  const demoBook = useMemo(() => demo && demoView(demo.book, demo.day, demo.language, language), [demo, language])
  const [page, choose] = useState(0),
    [editor, edit] = useState<Edit | null>(null)
  const [notice, tell] = useState<Message | ''>(''),
    [error, fail] = useState<Message | ''>('')
  const [motion, setMotion] = useState(motionPreference)
  const [unsaved, setUnsaved] = useState<Record<string, string>>({})
  const main = useRef<HTMLElement>(null),
    file = useRef<HTMLInputElement>(null)
  useEffect(() => {
    loadBook()
      .then(update)
      .catch((err) => {
        // A damaged document still has a known head revision. Never guess it after an I/O error.
        if (err instanceof UnreadableSnapshot) update({ book: empty(), revision: err.revision })
        setBroken(true)
      })
    const onPreference = (e: StorageEvent) => {
      const key = e.key
      if (key !== maskKey && key !== motionKey) return
      if (key === maskKey) setMask(e.newValue === 'on')
      else setMotion(motionPreference())
      setUnsaved(({ [key]: _, ...rest }) => rest)
    }
    window.addEventListener('storage', onPreference)
    const refresh = () => setDay(today()),
      timer = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('storage', onPreference)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => tell(''), 2700)
      return () => clearTimeout(timer)
    }
  }, [notice])
  const book = demoBook ?? personal?.book ?? empty()
  const plans = useMemo(() => book.plans?.length ? schedule(book) : [], [book])
  if (!personal && !broken)
    return (
      <div className="fatal">
        <Orbit className="green" size={54} />
      </div>
    )
  const p = totals(book, day)
  const start = !book.accounts.length
  const go = (i: number, filters = cleared) => {
    pending.current++
    setInitial(filters)
    choose(i)
    main.current?.scrollTo(0, 0)
    fail('')
  }
  const add = () => {
    pending.current++
    edit({ type: start ? 'account' : 'entry' })
  }
  const editCap = (category?: string) => edit({ type: 'budget', category })
  const persistDisplay = (changes: Record<string, string>) => {
    const failed: Record<string, string> = {}
    for (const [key, value] of Object.entries(changes)) {
      try { localStorage.setItem(key, value) } catch { failed[key] = value }
    }
    setUnsaved(failed)
  }
  const toggleMask = () => {
    setMask(!mask)
    persistDisplay({ ...unsaved, [maskKey]: mask ? 'off' : 'on' })
  }
  const toggleDemo = () => {
    setDemo(demo ? null : { book: sample(day, language), language, day })
    go(0)
    tell('')
  }
  const toggleMotion = () => {
    setMotion(!motion)
    persistDisplay({ ...unsaved, [motionKey]: motion ? 'off' : 'on' })
  }
  const showGoals = () => go(3)
  const txProps = { book, day, edit, more: () => go(1), add }
  const save = async (next: Ledger, msg: Message) => {
    if (demo) setDemo({ book: next, language, day: demo.day })
    else {
      if (!personal) throw new LedgerError('openFailed')
      const revision = await saveBook(next, personal.revision)
      update({ book: next, revision })
      setBroken(false)
    }
    fail('')
    tell(demo ? 'demoChange' : msg)
  }
  async function output(entries?: readonly Entry[]) {
    if (demo || broken) return
    const request = ++pending.current
    fail('')
    try {
      if (await exportBook(book, entries) && pending.current === request) tell('exported')
    } catch {
      if (pending.current === request) fail('exportFailed')
    }
  }
  async function restore(source: File | number) {
    if (demo || !personal) return
    const request = ++pending.current
    fail('')
    tell('')
    try {
      const data = typeof source === 'number' ? (await loadBook(source)).book : await readBackup(source, day)
      // An earlier read must not replace a newer preview, draft or a different ledger.
      if (request === pending.current) edit({ type: 'restore', data,
        revision: typeof source === 'number' ? source : undefined, unreadable: broken })
    } catch (err) {
      if (request === pending.current) fail(typeof source === 'number' ? 'versionFailed' :
        err instanceof LedgerError && err.key === 'backupFuture' ? err.key : 'backupFailed')
    }
  }
  const previous = personal && !demo && <PreviousVersions key={personal.revision} revision={personal.revision} preview={restore} />
  const dialog = editor && <Editor {...{ book, day, save, mask }} edit={editor} close={() => edit(null)} />
  const restoreButton = personal && !demo && <>
    <button className="ghost" onClick={() => file.current?.click()}><Upload /> {t.restore}</button>
    <input hidden type="file" accept=".json" ref={file} onChange={(e) => {
      const source = e.target.files?.[0]
      if (source) restore(source)
      e.target.value = ''
    }} />
  </>
  if (broken)
    return (
      <div className="fatal">
        <DatabaseBackup />
        <h2>{t.openFailed}</h2>
        <p>{personal ? t.recoveryHint : t.openHint}</p>
        <button className="primary" onClick={() => location.reload()}>
          {t.retry}
        </button>
        {restoreButton}
        {previous}
        {error && <p className="coral" role="alert">{t[error]}</p>}
        {dialog}
      </div>
    )
  let content: ReactNode
  switch (page) {
    case 0:
      content = (
        <>
          <Reminders rows={plans} day={day} open={() => go(5)} />
          {start ? (
            <section className="panel hero welcome">
              <Planet motion={motion} />
              <div className="summary">
                <div className="green line">
                  <Sparkles size={17} />
                  {t.welcome}
                </div>
                <h2>{t.start}</h2>
                <p>
                  {t.firstAccount}
                  <br />
                  {t.localHint}
                </p>
                <div className="line">
                  <button className="primary" onClick={add}>
                    <Plus />
                    {t.addAccount}
                  </button>
                  <button className="ghost" onClick={toggleDemo}>
                    {t.tryDemo}
                    <ArrowLeft />
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <Hero {...{ book, day, motion, mask, toggleMask }} monthData={p}
              startExpense={(draft) => edit({ type: 'entry', draft })} />
          )}
          {start ? (
            <div className="columns three onboarding">
              {[
                [WalletCards, t.myAccounts, t.accountsHint],
                [Target, t.monthlyBudget, t.budgetHint],
                [PiggyBank, t.savings, t.savingsHint],
              ].map(([Icon, label, desc], i) => {
                const Symbol = Icon as typeof WalletCards
                return (
                  <button
                    key={i}
                    className="panel block"
                    onClick={() =>
                      edit(
                        i === 0
                          ? { type: 'account' }
                          : i === 1
                            ? { type: 'budget' }
                            : { type: 'goal' },
                      )
                    }
                  >
                    <span className="stamp">
                      <Symbol />
                    </span>
                    <h2>{String(label)}</h2>
                    <p>{String(desc)}</p>
                    <ChevronLeft />
                  </button>
                )
              })}
            </div>
          ) : (
            <>
              <div className="columns">
                <Trend {...{ book, day, mask }} />
                <Budget {...{ book, day, mask }} edit={() => editCap()} />
              </div>
              <CategoryCaps book={book} month={p} edit={editCap} alerts />
              <div className="columns">
                <Entries {...txProps} />
                <Goals {...{ book, edit }} more={showGoals} />
              </div>
            </>
          )}
        </>
      )
      break
    case 1:
      content = <Entries {...txProps} initial={initial} output={demo ? undefined : output} />
      break
    case 2:
      content = (
        <>
          <div className="between">
            <h2>
              {t.totalAccounts} · {mask ? '••••••••' : <Money n={p.total} />}
            </h2>
            <button className="ghost" onClick={() => edit({ type: 'account' })}>
              <Plus />
              {t.newAccount}
            </button>
          </div>
          <div className="columns equal">
            {book.accounts.map((a) => {
              const n = balance(book, a.id, day)
              return (
                <section className="panel block account" key={a.id}>
                <button className="account-edit"
                  onClick={() => edit({ type: 'account', item: a })}
                >
                  <div className="between">
                    <span className="stamp">
                      <Landmark />
                    </span>
                    <Pencil size={16} />
                  </div>
                  <h2 dir="auto">{a.name}</h2>
                  <div className={!mask && n < 0 ? 'coral' : ''}>
                    {mask ? '••••••••' : <Money n={n} />}
                  </div>
                  <small>{t.opening} · {mask ? '••••••••' : money(a.opening)}</small>
                </button>
                <button className="link account-transactions" onClick={() => go(1, { ...cleared, account: a.id })}>
                  {t.accountHistory} <ChevronLeft />
                </button>
                </section>
              )
            })}
          </div>
          {start && <p>{t.noAccounts}</p>}
          {book.accounts.length > 1 && (
            <p>{t.transferHint}</p>
          )}
        </>
      )
      break
    case 3:
      content = (
        <>
          <div className="columns equal">
            <Budget {...{ book, day, mask }} edit={() => editCap()} />
            <Goals {...{ book, edit }} />
          </div>
          <CategoryCaps book={book} month={p} edit={editCap} />
          <div className="panel block">
            <h2>{t.reserved}</h2>
            <p>
              {text(`${money(p.reserved)} برای هدف‌ها کنار گذاشتی.`, `You’ve set aside ${money(p.reserved)} for your goals.`)}{' '}
              {mask ? null : p.reserved > p.total
                ? text(`موجودی حساب‌ها ${money(p.reserved - p.total)} کمتر از این مبلغه.`, `Your balance is ${money(p.reserved - p.total)} short of that amount.`)
                : text(`بعد از پس‌انداز، ${money(p.available)} باقی می‌مونه.`, `That leaves ${money(p.available)} available.`)}
            </p>
            <p>
              {t.reserveHint}
            </p>
          </div>
        </>
      )
      break
    case 4:
      content = <Reports {...{ book, day, mask }} drill={(kind, category, first, last) =>
        go(1, { ...cleared, kind, category, from: dateText(first, true), until: dateText(last, true) })
      } />
      break
    case 5:
      content = <Planner rows={plans} day={day} account={book.accounts[0]?.id} mask={mask} edit={edit} />
      break
    default:
      content = (
        <>
          <section className="panel block settings">
            <h2>{t.backups}</h2>
            <p>{t.backupHint}</p>
            {demo ? (
              <p className="gold">{t.demoBackupHint}</p>
            ) : (
              <div className="line wrap">
                <button className="ghost" onClick={() => output()}>
                  <Download />
                  {t.backup}
                </button>
                {restoreButton}
                <button className="ghost" onClick={() => output(book.entries)}>
                  <FileDown />
                  {t.exportCsv}
                </button>
              </div>
            )}
          </section>
          {previous}
          <section className="panel block settings">
            <h2>{t.display}</h2>
            <div className="between language-setting">
              <p>{t.language}</p>
              <LanguageSwitch />
            </div>
            <div className="between">
              <p>{t.motion}</p>
              <button className="ghost" aria-pressed={motion} onClick={toggleMotion}>
                {motion ? <Pause /> : <Play />}
                {motion ? t.pause : t.play}
              </button>
            </div>
          </section>
          <section className="panel block settings">
            <h2>{t.about}</h2>
            <p>{t.version} <bdi dir="ltr">{digits('0.5.0')}</bdi> {t.platform}</p>
            <p>{t.transferBackup}</p>
            <button className="link" onClick={toggleDemo}>
              {demo ? t.exitDemo : t.enterDemo}
              <ArrowLeft />
            </button>
          </section>
        </>
      )
  }
  return (
    <div className={'shell ' + (motion ? '' : 'still')}>
      <aside>
        <div className="brand">
          <img src={mark} alt="" />
          <div>
            <b>Cashify</b>
            <small>Your Personal Cash App</small>
          </div>
        </div>
        <nav>
          {nav.map(([title, Icon], i) => (
            <button
              key={i}
              aria-label={t[title]}
              title={t[title]}
              aria-current={page === i ? 'page' : undefined}
              onClick={() => go(i)}
            >
              <Icon />
              <span>{t[title]}</span>
            </button>
          ))}
        </nav>
        <div className="sidefoot">
          <button title={demo ? t.personal : t.demo} onClick={toggleDemo}>
            <Orbit />
            <span>{demo ? t.personal : t.demo}</span>
          </button>
          <div className="line">
            <ShieldCheck />
            <small>{t.local}</small>
          </div>
        </div>
      </aside>
      <main ref={main}>
        <div className="inner">
          <header className="between">
            <div>
              <h1>{t[nav[page][0]]}</h1>
              <div className="line muted">
                <CalendarDays size={15} />
                {new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR' : 'en-US', { calendar: 'persian', dateStyle: 'full' }).format(new Date())}
              </div>
            </div>
            <div className="line header-actions">
              {page === 0 && <LanguageSwitch />}
              <button className="primary" onClick={add}>
                <Plus />
                {start ? t.addAccount : t.addEntry}
              </button>
            </div>
          </header>
          {demo && (
            <div className="demo between">
              <span className="line">
                <Orbit size={18} />
                {t.demoHint}
              </span>
              <button onClick={toggleDemo}>
                {t.exitDemo} <ArrowLeft size={16} />
              </button>
            </div>
          )}
          {error && (
            <div className="error between" role="alert">
              {t[error]}
              <button className="icon" aria-label={t.close} onClick={() => fail('')}>
                <X />
              </button>
            </div>
          )}
          <div key={`${page}-${!!demo}`} className="view">
            {content}
          </div>
        </div>
      </main>
      {dialog}
      {Object.keys(unsaved).length ? <div className="toast preference-error" role="alert">
        {t.displayUnsaved}
        <button className="link" onClick={() => persistDisplay(unsaved)}>{t.retry}</button>
        <button className="link" onClick={() => setUnsaved({})}>{t.close}</button>
      </div> : notice && (
        <div className="toast line" role="status">
          <Check />
          {t[notice]}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(
  <LanguageGate planet={<Planet motion={motionPreference()} />}>
    <App />
  </LanguageGate>,
)
