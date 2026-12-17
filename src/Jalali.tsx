import { useLayoutEffect, useId, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { calendarDays, weekIndex } from './calendar.ts'
import { parseDate, period, type totals } from './finance.ts'
import { useLocale } from './Language'

type Month = ReturnType<typeof period>

export function MonthSwitch({ day, offset, setOffset, future = false }: {
  day: number
  offset: number
  setOffset: (n: number) => void
  future?: boolean
}) {
  const { t, monthName } = useLocale()
  const { year, month } = period(day, offset)
  return (
    <div className="line selectors">
      <button type="button" aria-label={t.previousMonth} className="icon"
        disabled={year === 1200 && month === 1} onClick={() => setOffset(offset - 1)}>
        <ChevronRight />
      </button>
      <button type="button" className="month" title={t.month} aria-live="polite" onClick={() => setOffset(0)}>
        {monthName({ year, month })}
      </button>
      <button type="button" aria-label={t.nextMonth} className="icon" disabled={future ? year === 1599 && month === 12 : offset >= 0}
        onClick={() => setOffset(offset + 1)}>
        <ChevronLeft />
      </button>
    </div>
  )
}

function DayGrid({ month, day, selected, pick, activity, future = false }: {
  month: Month
  day: number
  selected: number
  pick: (date: number) => void
  activity?: ReturnType<typeof calendarDays>
  future?: boolean
}) {
  const firstColumn = weekIndex(month.first) + 1
  const { en, weekdays, dateText, digits, fmt, monthName, text, money, entriesCount } = useLocale()
  return (
    <div className="day-grid" role="group" aria-label={monthName(month)}>
      {weekdays.map((name) => <small key={name} title={name}>{en ? name.slice(0, 3) : activity ? name : name[0]}</small>)}
      {Array.from({ length: month.last - month.first + 1 }, (_, i) => {
        const date = month.first + i
        const cell = activity?.days[i]
        const heat = cell?.spent && activity ? Math.sqrt(cell.spent / activity.highest) : 0
        const label = `${weekdays[weekIndex(date)]} ${dateText(date)} ${digits(month.year)}`
        const summary = cell?.count
          ? ` · ${entriesCount(cell.count)} · ${text(`هزینه ${fmt(cell.spent)} و درآمد ${money(cell.income)}`, `Expenses: ${money(cell.spent)}, income: ${money(cell.income)}`)}`
          : ''
        return (
          <button type="button" key={date} className="calendar-day" data-date={dateText(date, true)}
            aria-current={date === day ? 'date' : undefined} aria-pressed={selected === date}
            aria-label={label + summary} title={label + summary} disabled={!future && date > day}
            style={{
              gridColumnStart: i === 0 ? firstColumn : undefined,
              backgroundColor: heat ? `rgb(239 104 92 / ${0.12 + heat * 0.46})` : undefined,
            }}
            onClick={() => pick(date)}>
            {fmt(i + 1)}
            {!!cell?.income && <i className="income-dot" />}
            {!!cell?.transfers && <i className="transfer-dot" />}
          </button>
        )
      })}
    </div>
  )
}

function Picker({ label, day, value, choose, close, future }: {
  label: string
  day: number
  value: string
  choose: (value: string) => void
  close: () => void
  future: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { t, dateText } = useLocale()
  const selected = parseDate(value)
  const [offset, setOffset] = useState(() => {
    if (!Number.isFinite(selected) || (!future && selected > day)) return 0
    const start = period(selected), now = period(day)
    return (start.year - now.year) * 12 + start.month - now.month
  })
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    el.querySelector<HTMLButtonElement>('.calendar-day[aria-pressed=true]:enabled')?.focus()
    return () => el.close()
  }, [])
  return (
    <dialog className="date-picker" ref={dialog} aria-label={label}
      onCancel={(e) => { e.preventDefault(); e.stopPropagation(); close() }}>
      <div className="between">
        <b>{label}</b>
        <button type="button" className="icon" aria-label={t.closeCalendar} onClick={close}><X /></button>
      </div>
      <MonthSwitch {...{ day, offset, setOffset, future }} />
      <DayGrid day={day} selected={selected} month={period(day, offset)} future={future} pick={(date) => {
        choose(dateText(date, true))
        close()
      }} />
    </dialog>
  )
}

export function DateField({ day, name, label, value, change, invalid }: {
  day: number
  name: 'date' | 'from' | 'until' | 'start'
  label: string
  value: string
  change: (value: string) => void
  invalid?: boolean
}) {
  const [open, setOpen] = useState(false)
  const { t, digits, text, dateText } = useLocale()
  const id = useId()
  const entry = name === 'date'
  return (
    <div className={entry || name === 'start' ? 'date-entry' : 'range'}>
      <label htmlFor={id}>{label}</label>
      <div className="date-line">
        <div className="date-control">
          <input id={id} name={name} value={digits(value)} dir="ltr" required={entry} aria-invalid={invalid}
            placeholder={digits('1405/01/01')} onChange={(e) => change(e.target.value)} />
          <button type="button" className="icon date-trigger" aria-label={text(`تقویم ${label}`, `Choose date: ${label}`)}
            aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
            <CalendarDays />
          </button>
        </div>
        {entry && <div className="tabs quick-dates">
          {[t.today, t.yesterday].map((title, i) => (
            <button type="button" key={title} aria-pressed={parseDate(value) === day - i}
              onClick={() => change(dateText(day - i, true))}>{title}</button>
          ))}
        </div>}
      </div>
      {open && <Picker {...{ day, label, value }} future={name === 'start'} choose={change} close={() => setOpen(false)} />}
    </div>
  )
}

export function SpendingCalendar({ month, day, openDay }: {
  month: ReturnType<typeof totals>
  day: number
  openDay: (date: number) => void
}) {
  const activity = calendarDays(month, month.rows, day)
  const { t, types, monthName, money, dateText, entriesCount } = useLocale()
  const { days, peaks } = activity
  const [choice, select] = useState<number | null>(null)
  const selected = choice !== null && choice <= day ? choice :
    peaks[0]?.date ?? days.findLast((d) => d.count)?.date ?? Math.min(day, month.last)
  const current = days[selected - month.first]
  return (
    <section className="panel block spending-calendar">
      <div className="calendar-body">
        <div className="between wrap">
          <h2 className="line"><CalendarDays size={18} />{t.calendar} · {monthName(month)}</h2>
          <div className="calendar-key line">
            <small><i className="expense-scale" />{t.expenses}</small>
            <small><i className="income-dot" />{types.income}</small>
            <small><i className="transfer-dot" />{types.transfer}</small>
          </div>
        </div>
        <DayGrid {...{ month, day, selected, activity }} pick={select} />
      </div>
      <div className="calendar-info">
        <div className="peak">
          <small>{t.peak}</small>
          {peaks.length ? <>
            <div className="line wrap">{peaks.map((d) => (
              <button key={d.date} type="button" className="link" onClick={() => select(d.date)}>{dateText(d.date)}</button>
            ))}</div>
            <b>{money(activity.highest)}</b>
          </> : <small>{t.noSpending}</small>}
        </div>
        <div className="day-detail" aria-live="polite">
          <div className="between"><b>{dateText(selected)}</b><small>{entriesCount(current.count)}</small></div>
          <div className="between"><small>{types.income}</small><b className="green">{money(current.income)}</b></div>
          <div className="between"><small>{t.expenses}</small><b className="coral">{money(current.spent)}</b></div>
          <button className="link" disabled={!current.count} onClick={() => openDay(selected)}>
            {t.dayEntries} <ChevronLeft />
          </button>
        </div>
      </div>
    </section>
  )
}
