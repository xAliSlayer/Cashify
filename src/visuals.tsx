import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpLeft,
  ChevronLeft,
  Eye,
  EyeOff,
  Pencil,
  ShoppingBag,
  Target,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import { capState, categories, categorySpending, previousMonth, price, purchasePlan, totals, trend, type Entry, type Ledger } from './finance.ts'
import { useLocale } from './Language'
import { Amount } from './Editor'
import { MonthSwitch, SpendingCalendar } from './Jalali'

export function Money({ n, signed = false }: { n: number; signed?: boolean }) {
  const { fmt, unit, en } = useLocale()
  return (
    <span className="money">
      <bdi dir="ltr">
        {signed && n > 0 ? '+' : ''}
        {fmt(n)}
      </bdi>{' '}
      <small>{en && Math.abs(n) === 1 ? 'toman' : unit}</small>
    </span>
  )
}

export function Planet({ motion, spent = 0, limit = 0, projected = false }: {
  motion: boolean; spent?: number; limit?: number; projected?: boolean
}) {
  const { t, usageText } = useLocale()
  const usage = limit ? spent / limit : null
  const ref = useRef<HTMLCanvasElement>(null)
  const budget = useRef(usage)
  useEffect(() => {
    budget.current = usage
    ref.current?.dispatchEvent(new Event('budgetchange'))
  }, [usage])
  const [ready, show] = useState(false)
  useEffect(() => {
    let disposed = false,
      clean: (() => void) | undefined
    const el = ref.current!
    const lost = () => show(false)
    el.addEventListener('webglcontextlost', lost)
    import('./planet')
      .then(({ mountPlanet }) => {
        if (disposed) return
        clean = mountPlanet(el, motion, budget)
        show(true)
      })
      .catch(() => {
        if (!disposed) show(false)
      })
    return () => {
      disposed = true
      clean?.()
      el.removeEventListener('webglcontextlost', lost)
    }
  }, [motion])
  const label = usage === null ? '' : `${projected ? t.afterPurchase : t.usage} ${usageText(spent, limit)}`
  return (
    <div className="sky" aria-hidden="true">
      <div className={'fallback ' + (ready ? 'gone' : '')}>
        {usage !== null && <i className="fallback-ring" style={{
          background: `conic-gradient(${usage > 1 ? 'var(--red)' : 'var(--gold)'} ${Math.min(usage, 1) * 100}%, #ffffff18 0)`,
        }} />}
      </div>
      <canvas ref={ref} style={{ opacity: +ready }} title={`${label}  ${t.rotate}`.trim()} />
      {usage !== null && (
        <span className={'orbit-label ' + (usage > 1 ? 'coral' : 'gold')}>{label}</span>
      )}
    </div>
  )
}

function CapFeedback({ label, limit, spent, state }: {
  label: string; limit: number; spent: number; state: ReturnType<typeof capState>
}) {
  const { t, capStatus } = useLocale()
  return (
    <div className="between" data-state={state}>
      <small>{label}</small>
      <span className={capTone[state]}>
        {state === 'unset' ? t.noCap : capStatus(limit, spent)}
      </span>
    </div>
  )
}

export function Hero({ book, day, motion, mask, toggleMask, monthData, startExpense }: {
  book: Ledger; day: number; motion: boolean; mask: boolean; toggleMask: () => void
  monthData: ReturnType<typeof totals>
  startExpense: (draft: Omit<Entry, 'id'>) => void
}) {
  const { total, daily, income, spent, month, limit } = monthData
  const { t, text, categoryName, budgetTitle, months } = useLocale()
  const monthLabel = months[month - 1]
  const [preview, setPreview] = useState<{ input: string; category: string } | null>(null)
  const open = preview !== null
  const simulate = useMemo(() => open ? purchasePlan(book, monthData) : null, [book, monthData, open])
  const amount = price(preview?.input ?? '')
  const after = simulate && preview ? simulate(amount, preview.category) : null
  const eye = (
    <button type="button" className="icon" aria-label={mask ? t.showBalance : t.hideBalance} onClick={toggleMask}>
      {mask ? <EyeOff /> : <Eye />}
    </button>
  )
  return (
    <section className={'hero panel' + (open ? ' simulating' : '')}>
      <Planet motion={motion} limit={limit} spent={after?.spent ?? spent} projected={!!after} />
      {preview ? (
        <div className="purchase" onKeyDown={(e) => {
          if (e.key === 'Escape') setPreview(null)
        }}>
          <div className="between">
            <h2 className="line"><ShoppingBag size={18} />{t.purchase}</h2>
            <div className="line">{eye}
              <button className="icon close-preview" aria-label={t.close} onClick={() => setPreview(null)}><X /></button>
            </div>
          </div>
          <div className="purchase-fields">
            <Amount name="purchase" label={t.amount} focus onValue={(input) => setPreview({ ...preview, input })} />
            <label>{t.category}
              <select name="purchase-category" value={preview.category}
                onChange={(e) => setPreview({ ...preview, category: e.target.value })}>
                {categories.expense.map((category) => <option key={category} value={category}>{categoryName(category)}</option>)}
              </select>
            </label>
          </div>
          <div className="purchase-result" aria-live="polite">
            <div className="purchase-compare">
              <span /><small>{t.beforePurchase}</small><small>{t.afterPurchase}</small>
              <small>{t.balance}</small>
              <b>{mask ? '••••••••' : <Money n={total} />}</b>
              <b key={`total-${after?.total}`} className={!mask && after && after.total < 0 ? 'coral' : ''}>
                {mask ? '••••••••' : after ? <Money n={after.total} /> : '…'}
              </b>
              <small>{t.daily}</small>
              <b>{mask ? '••••••••' : <Money n={daily} />}</b>
              <b key={`daily-${after?.daily}`}>{mask ? '••••••••' : after ? <Money n={after.daily} /> : '…'}</b>
            </div>
            {after ? (
              <div className="purchase-caps">
                <CapFeedback label={budgetTitle(monthLabel)} limit={limit} spent={after.spent} state={after.monthState} />
                <CapFeedback label={categoryName(preview.category)} limit={after.categoryLimit} spent={after.categorySpent} state={after.categoryState} />
              </div>
            ) : preview.input ? (
              <p className="coral" role="alert">{amount > 0 && amount < 1e15
                ? t.tooLarge : t.positiveAmount}</p>
            ) : null}
          </div>
          <button className="primary handoff" disabled={!after} onClick={() => {
            if (!after) return
            setPreview(null)
            startExpense({ kind: 'expense', amount, category: preview.category, date: day,
              account: book.accounts[0].id, to: '', note: '' })
          }}>{t.handoff} <ChevronLeft /></button>
        </div>
      ) : <div className="summary">
        <div className="line muted">
          <Wallet size={18} />
          {t.totalBalance}
          {eye}
          <button className="preview-toggle" onClick={() => setPreview({ input: '', category: categories.expense[0] })}>
            <ShoppingBag />{t.purchase}
          </button>
        </div>
        <div className={'balance ' + (!mask && total < 0 ? 'coral' : '')} key={total}>
          {mask ? '••••••••' : <Money n={total} />}
        </div>
        <div className="flows">
          <div>
            <span className="stamp green">
              <ArrowDownRight />
            </span>
            <div>
              <small>{text(`درآمد ${monthLabel}`, `${monthLabel} income`)}</small>
              <strong>
                <Money n={income} />
              </strong>
            </div>
          </div>
          <div>
            <span className="stamp coral">
              <ArrowUpLeft />
            </span>
            <div>
              <small>{text(`هزینهٔ ${monthLabel}`, `${monthLabel} expenses`)}</small>
              <strong>
                <Money n={spent} />
              </strong>
            </div>
          </div>
        </div>
      </div>}
    </section>
  )
}

export function Trend({ book, day, mask }: { book: Ledger; day: number; mask: boolean }) {
  const { t, fmt, dateText, dir } = useLocale()
  const [count, range] = useState(30)
  const [at, inspect] = useState<number | null>(null)
  const id = useId()
  const { points, diff } = trend(book, day, count),
    min = Math.min(...points),
    max = Math.max(...points)
  const pad = Math.max(1, (max - min) * 0.13)
  const x = (i: number) => (i * 600) / (count - 1),
    y = (n: number) => 150 - ((n - min + pad) * 150) / (max - min + 2 * pad)
  const line = points
    .map((p, i) => {
      if (!i) return `M0 ${y(p)}`
      const mid = (x(i - 1) + x(i)) / 2
      return `C${mid} ${y(points[i - 1])},${mid} ${y(p)},${x(i)} ${y(p)}`
    })
    .join(' ')
  return (
    <section className="panel block trend">
      <div className="between">
        <h2>{t.trend}</h2>
        <div className="tabs" role="group" aria-label={t.chartRange}>
          {[7, 30, 90].map((n) => (
            <button
              key={n}
              onClick={() => {
                range(n)
                inspect(null)
              }}
              aria-pressed={count === n}
            >
              {fmt(n)} {t.days}
            </button>
          ))}
        </div>
      </div>
      <div className={'trendtext line ' + (at !== null ? '' : diff >= 0 ? 'green' : 'coral')}>
        {at === null ? (
          <>
            <TrendingUp size={16} />
            <Money n={diff} signed />
            <small>{t.change}</small>
          </>
        ) : (
          <>
            <small>{dateText(day - count + at + 1)}</small>
            {mask ? '••••••••' : <Money n={points[at]} />}
          </>
        )}
      </div>
      <div
        className="plot"
        dir="ltr"
        onPointerLeave={() => inspect(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          inspect(
            Math.max(0, Math.min(count - 1, Math.round(((e.clientX - r.left) / r.width) * (count - 1)))),
          )
        }}
      >
        <svg
          preserveAspectRatio="none"
          viewBox="0 0 600 150"
          width="100%"
          height="100%"
          aria-label={t.chartUnit}
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#42e5bb" stopOpacity=".32" />
              <stop offset="1" stopColor="#42e5bb" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 50, 100, 150].map((v) => (
            <path key={v} d={`M0 ${v}H600`} stroke="#ffffff18" strokeDasharray="4 6" />
          ))}
          <g className="trend-series" key={count}>
          <path d={`${line} L600 150 H0Z`} fill={`url(#${id})`} />
          <path
            d={line}
            stroke="var(--mint)"
            vectorEffect="non-scaling-stroke"
            strokeWidth="2.6"
            fill="none"
          />
          </g>
        </svg>
        {at !== null && <span className="guide" style={{ left: `${x(at) / 6}%` }} />}
        <i
          className="dot"
          style={{ left: `${x(at ?? count - 1) / 6}%`, top: `${y(points[at ?? count - 1]) / 1.5}%` }}
        />
        <div className="axis">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} dir={dir}>
              {i === 4 ? t.today : dateText(day - count + 1 + Math.round(((count - 1) * i) / 4))}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

const capTone = { unset: 'muted', normal: 'green', warning: 'gold', reached: 'gold', over: 'coral' }

export function CategoryCaps({ book, month, edit, alerts = false }: {
  book: Ledger
  month: ReturnType<typeof totals>
  edit: (category: string) => void
  alerts?: boolean
}) {
  const { t, monthName, categoryName, capStatus, money, progress } = useLocale()
  const rows = categorySpending(book, month).filter(({ state }) =>
    !alerts || state === 'warning' || state === 'reached' || state === 'over',
  )
  if (!rows.length) return null
  return (
    <section className={'panel block caps' + (alerts ? ' alerts' : '')}>
      <h2>{alerts ? t.alerts : t.categoryCaps} · {monthName(month)}</h2>
      {!alerts && <p>{t.categoryHint}</p>}
      <div className="cap-grid">
        {rows.map(({ category, limit, spent, state }) => (
          <button key={category} className="cap" data-state={state} onClick={() => edit(category)}>
            <span className="between"><b>{categoryName(category)}</b><Pencil size={15} /></span>
            {!alerts && <small>{limit ? progress(spent, limit) : money(spent)}</small>}
            {limit > 0 && <progress max={limit} value={Math.min(spent, limit)} aria-label={categoryName(category)} />}
            <span className={capTone[state]}>
              {state === 'unset' ? t.setCap : capStatus(limit, spent)}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

export function Budget({
  book,
  day,
  mask,
  edit,
  offset = 0,
}: {
  book: Ledger
  day: number
  mask: boolean
  edit: () => void
  offset?: number
}) {
  const { spent, limit, days, daily, month, left, reserved } = totals(book, day, offset)
  const { t, budgetTitle, months, fmt, usageText, money, en } = useLocale()
  const state = capState(spent, limit)
  const frac = limit ? spent / limit : 0
  const percent = usageText(spent, limit)
  return (
    <section className="panel block budget">
      <div className="between">
        <h2>{budgetTitle(months[month - 1])}</h2>
        <button className="icon" onClick={edit} aria-label={t.editBudget}>
          <Pencil />
        </button>
      </div>
      {limit ? (
        <>
          <div className="budgetview">
            <div
              className={'ring ' + capTone[state]}
              style={{ background: `conic-gradient(currentColor ${Math.min(100, frac * 100)}%, #262d38 0)` }}
            >
              <div>
                <strong className={percent.length > 4 ? 'long' : undefined}>{percent}</strong>
                <small>{t.used}</small>
              </div>
            </div>
            <div className="budgetnums">
              <small>{t.cap}</small>
              <Money n={limit} />
              <small>{state === 'over' ? t.overBudget : state === 'warning' ? t.nearBudget : t.remaining}</small>
              <span className={capTone[state]} data-state={state}>
                {state === 'reached' ? t.reached : <Money n={Math.abs(limit - spent)} />}
              </span>
            </div>
          </div>
        </>
      ) : (
        <div className="no-budget">
          <p>{t.setBudgetHint}</p>
          <button className="ghost" onClick={edit}>
            {t.setBudget}
          </button>
        </div>
      )}
      {offset === 0 && (
        <details>
          <summary>
            <span className="line">
              <Target size={17} />
              {t.daily}
            </span>
            {mask ? '••••••••' : <Money n={daily} />}
          </summary>
          <p>
            {en ? `You’ve set aside ${money(reserved)} for your goals. ${limit ? 'After applying your budget cap, ' : ''}${mask ? '••••••••' : money(left)} left for ${fmt(days)} ${days === 1 ? 'day' : 'days'}, including today. Unrecorded payments aren’t included.` :
              `از موجودی، ${money(reserved)} برای هدف‌ها کنار گذاشتی. ${limit ? 'با در نظر گرفتن سقف بودجه، ' : ''}${mask ? '••••••••' : fmt(left)} تومان برای ${fmt(days)} روز باقی مونده، با احتساب امروز. پرداخت‌های ثبت‌نشده توی این عدد نیستن.`}
          </p>
        </details>
      )}
    </section>
  )
}

export function Reports({ book, day, mask, drill }: {
  book: Ledger; day: number; mask: boolean
  drill: (kind: 'income' | 'expense' | '', category: string, first: number, last: number) => void
}) {
  const [offset, setOffset] = useState(0)
  const { t, types, categoryName, text, fmt, months, dir, en, percent: percentText, dateText, monthName } = useLocale()
  const compact = (n: number) => Math.abs(n) >= 1e9
    ? fmt(Math.round(n / 1e8) / 10) + text(' م‌م', 'B')
    : Math.abs(n) >= 1e6
      ? fmt(Math.round(n / 1e5) / 10) + text(' م', 'M')
      : Math.abs(n) >= 1000 ? fmt(Math.round(n / 100) / 10) + text(' ه', 'K') : fmt(n)
  const [kind, setKind] = useState<'income' | 'expense'>('expense')
  const p = totals(book, day, offset),
    groups = new Map<string, number>()
  for (const e of p.rows)
    if (e.kind === kind) groups.set(e.category, (groups.get(e.category) ?? 0) + e.amount)
  const rows = [...groups.entries()].sort((a, b) => b[1] - a[1])
  const before = previousMonth(book, day, offset)
  const periods = Array.from({ length: 6 }, (_, i) => totals(book, day, offset + i - 5))
  const max = Math.max(1, ...periods.flatMap((m) => [m.spent, m.income]))
  return (
    <>
      <div className="between">
        <h2>{t.monthlyReport}</h2>
        <MonthSwitch {...{ day, offset, setOffset }} />
      </div>
      <div className="columns three">
        {[
          [types.income, p.income],
          [t.expenses, p.spent],
          [t.monthlyNet, p.income - p.spent],
        ].map(([title, n], i) => (
          <div className="panel block metric" key={title}>
            <small>{title}</small>
            <span className={i === 1 || Number(n) < 0 ? 'coral' : 'green'}>
              <Money key={n} n={Number(n)} />
            </span>
          </div>
        ))}
      </div>
      <section className="panel block monthly-comparison" key={p.key}>
        <h2>{t.compared} {monthName(before)}{before.end < before.last && ` · ${t.until} ${dateText(before.end)}`}</h2>
        <div className="columns equal">
          {(['income', 'spent'] as const).map(key => {
            const delta = p[key] - before[key]
            const scale = Math.max(p[key], before[key], 1)
            return <div key={key}>
              <div className="between wrap">
                <b>{key === 'income' ? types.income : t.expenses}</b>
                <span className={!delta ? 'muted' : (delta > 0) === (key === 'income') ? 'green' : 'coral'}>
                  <Money n={delta} signed />
                </span>
              </div>
              {[p, before].map(m => <div className="compare-line" key={m.key}>
                <small>{months[m.month - 1]}</small>
                <progress value={m[key]} max={scale} aria-label={monthName(m)} />
                <Money n={m[key]} />
              </div>)}
            </div>
          })}
        </div>
      </section>
      <SpendingCalendar key={p.key} month={p} day={day} openDay={(date) => drill('', '', date, date)} />
      <div className="columns equal">
        <section className="panel block">
          <div className="between">
            <h2>{t.breakdown}</h2>
            <div className="tabs">
              <button aria-pressed={kind === 'expense'} onClick={() => setKind('expense')}>
                {t.expenses}
              </button>
              <button aria-pressed={kind === 'income'} onClick={() => setKind('income')}>
                {types.income}
              </button>
            </div>
          </div>
          {!rows.length && <p>{t.noCategory}</p>}
          {rows.map(([name, n]) => {
            const percent = (n / (kind === 'expense' ? p.spent : p.income)) * 100
            return (
              <button key={name} className="barrow" onClick={() => drill(kind, name, p.first, Math.min(day, p.last))}>
                <span className="between">
                  <span>
                    {categoryName(name)} <small>{percentText(Math.round(percent))}</small>
                  </span>
                  <span className="line"><Money n={n} /><ChevronLeft size={15} /></span>
                </span>
                <progress max={100} value={percent} />
              </button>
            )
          })}
        </section>
        <section className="panel block">
          <h2>{t.sixMonths}</h2>
          <div className="line legends">
            <span className="green">● {types.income}</span>
            <span className="coral">● {t.expenses}</span>
          </div>
          <div className="bars" dir="ltr" key={p.key}>
            {periods.map((m) => (
              <div key={m.key} dir={dir} title={text(`درآمد ${fmt(m.income)} و هزینه ${fmt(m.spent)} تومان`, `${months[m.month - 1]}: income ${fmt(m.income)}, expenses ${fmt(m.spent)} tomans`)}>
                <small>{compact(m.income - m.spent)}</small>
                <div>
                  <i style={{ height: `${(m.income * 100) / max}%` }} />
                  <i style={{ height: `${(m.spent * 100) / max}%` }} />
                </div>
                <small>{en ? months[m.month - 1].slice(0, 3) : months[m.month - 1]}</small>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="panel block between">
        <span>{t.closing}</span>
        {mask ? '••••••••' : <Money n={p.total} />}
      </div>
    </>
  )
}
