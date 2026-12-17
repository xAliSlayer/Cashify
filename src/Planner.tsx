import { BellRing, CalendarClock, Check, ChevronLeft, Pencil, Plus } from 'lucide-react'
import { useLocale } from './Language'
import type { Edit } from './Editor'
import type { schedule } from './finance.ts'

type Rows = ReturnType<typeof schedule>

export function Reminders({ rows, day, open }: { rows: Rows; day: number; open: () => void }) {
  const { t, fmt, dateText } = useLocale()
  const next = rows[0]
  if (!next || next.due === null) return null
  const dueCount = rows.filter(row => row.due !== null && row.due <= day).length
  return <button className="panel reminder" onClick={open}>
    <BellRing className={next.due < day ? 'coral' : 'gold'} />
    <strong>{dueCount ? `${t.plans} (${fmt(dueCount)})` : t.upcoming}</strong>
    <bdi dir="auto">{next.plan.name}</bdi>
    <span className={next.due < day ? 'coral' : 'gold'}>
      {next.due < day ? t.late + ' · ' : ''}{next.due === day ? t.dueNow : dateText(next.due, true)}
    </span>
    <ChevronLeft />
  </button>
}

export function Planner({ rows, day, account, mask, edit }: {
  rows: Rows; day: number; account?: string; mask: boolean; edit: (edit: Edit) => void
}) {
  const { t, money, fmt, dateText, categoryName, text } = useLocale()
  const show = (value: number) => mask ? '••••••••' : money(value)
  const outstanding = (kind: 'debt' | 'credit') => rows.reduce((n, { plan }) =>
    plan.kind === kind ? n + (plan.amount - plan.paid) : n, 0)
  const due = rows.filter(r => r.due !== null && r.due <= day).length
  return <>
    <div className="columns three plan-stats">
      <section className="panel block"><small>{t.debt}</small><b className="coral">{show(outstanding('debt'))}</b></section>
      <section className="panel block"><small>{t.credit}</small><b className="green">{show(outstanding('credit'))}</b></section>
      <section className="panel block"><small>{text('امروز و عقب‌افتاده', 'Due today or overdue')}</small><b className="gold">{fmt(due)}</b></section>
    </div>
    <section className="panel block planner">
      <div className="between">
        <h2 className="line"><CalendarClock className="green" />{t.plans}</h2>
        <button className="primary" onClick={() => edit({ type: 'plan' })}><Plus />{t.newPlan}</button>
      </div>
      {!rows.length && <div className="blank"><BellRing /><p>{t.emptyPlans}</p></div>}
      {rows.map(({ plan, due, index, completed }) => {
        const done = due === null
        const status = done ? t.complete : due < day ? t.late : due === day ? t.dueNow : t.upcoming
        const debt = 'paid' in plan
        const modify = () => edit({ type: 'plan', item: plan })
        const record = () => {
          if (debt || done) return
          if (!account) return edit({ type: 'account' })
          edit({ type: 'entry', draft: { account, to: '', kind: 'expense', category: plan.category,
            note: plan.name, amount: plan.amount, date: day, payment: { plan: plan.id, index } } })
        }
        return <article key={plan.id} className="plan-row">
          <div>
            <strong><bdi dir="auto">{plan.name}</bdi></strong>
            <small>{t[plan.kind]}{!debt && ` · ${categoryName(plan.category)}`}</small>
          </div>
          <div>
            <span className={done ? 'green' : due < day ? 'coral' : due === day ? 'gold' : 'muted'}>
              {done && <Check size={14} />} {status}
            </span>
            {!done && <small><bdi dir="ltr">{dateText(due, true)}</bdi></small>}
          </div>
          <div>
            <b>{show(debt ? plan.amount - plan.paid : done ? 0 : plan.amount)}</b>
            {debt && <small>{t.planTotal} · {show(plan.amount)}</small>}
            {plan.kind === 'installment' && <small>{text(`${fmt(completed)} از ${fmt(plan.count)} قسط`, `${fmt(completed)} of ${fmt(plan.count)} paid`)}</small>}
            {(plan.kind === 'installment' || debt) && <progress aria-label={plan.name}
              max={debt ? plan.amount : plan.count} value={debt ? plan.paid : completed} />}
          </div>
          <div className="line">
            {!done && <button className="ghost" onClick={debt ? modify : record}>
              {debt ? t.settle : account ? t.pay : t.addAccount}
            </button>}
            <button className="icon" aria-label={`${t.editPlan} · ${plan.name}`} onClick={modify}><Pencil /></button>
          </div>
        </article>
      })}
      <p>{t.planHint}</p><p>{t.recurringHint}</p>
    </section>
  </>
}
