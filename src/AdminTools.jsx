import { useEffect, useState } from 'react'
import { applyEdit, editError, EMPTY_WINDOW_DAYS, manifest, NEARLY_EMPTY, NEARLY_FULL, routeName, sailingLoads, today } from './admin.js'
import { allSailings, isClosed, openSailings, voucherLabel } from './catalog.js'
import { CABINS, fmt, fmtDate, fmtDateTime, getRoute, MAX_PAX, plural, ROUTES, SHIP_CAPACITY, toDate } from './domain.js'
import { Stars } from './Reviews.jsx'
import { Empty, Icon, Search } from './ui.jsx'

const shortDate = iso => toDate(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
const money = amount => fmt(amount).replace('.00', '')

/* ---------- overview: date range, trend, alerts ---------- */
const PRESETS = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['all', 'All time']]

export function DateRange({ range, resolved, onChange }) {
  return (
    <div className="range" role="group" aria-label="Date booked">
      <div className="range-presets">
        {PRESETS.map(([preset, label]) => (
          <button key={preset} type="button" aria-pressed={range.preset === preset} onClick={() => onChange({ preset })}>{label}</button>
        ))}
      </div>
      <label>From <input type="date" className="input" value={resolved.from} max={resolved.to}
        onChange={event => onChange({ preset: 'custom', from: event.target.value, to: resolved.to })} /></label>
      <label>To <input type="date" className="input" value={resolved.to} min={resolved.from} max={today()}
        onChange={event => onChange({ preset: 'custom', from: resolved.from, to: event.target.value })} /></label>
    </div>
  )
}

function niceMax(value) {
  if (value <= 0) return 1
  const power = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 2.5, 5, 10].map(step => step * power).find(step => step >= value)
}

export function TrendChart({ buckets }) {
  const [active, setActive] = useState(null)
  const max = niceMax(Math.max(...buckets.map(bucket => bucket.revenue), 0))
  const total = buckets.reduce((sum, bucket) => sum + bucket.revenue, 0)
  const label = bucket => bucket.start === bucket.end ? shortDate(bucket.start) : `${shortDate(bucket.start)} to ${shortDate(bucket.end)}`
  const marks = [...new Set([0, Math.floor((buckets.length - 1) / 2), buckets.length - 1])]
  const shown = active === null ? null : buckets[active]
  return (
    <div className="card">
      <h3><Icon name="chart" /> Revenue by date booked</h3>
      {!total ? <p className="muted small">No confirmed bookings were made in this period.</p> : <>
        <div className="trend" onMouseLeave={() => setActive(null)}>
          <div className="trend-axis" aria-hidden="true"><span>{money(max)}</span><span>{money(max / 2)}</span><span>₱0</span></div>
          <div className="trend-plot" role="img" aria-label={`Revenue per ${buckets[0].start === buckets[0].end ? 'day' : 'week'}, ${money(total)} in total. Use the table below for exact values.`}>
            {buckets.map((bucket, index) => (
              <div key={bucket.start} className={`trend-col${active === index ? ' active' : ''}`} tabIndex={0}
                onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)}>
                <span style={{ height: `${bucket.revenue / max * 100}%` }} />
              </div>
            ))}
            {shown && <div className="trend-tip" style={{ left: `${(active + 0.5) / buckets.length * 100}%` }}>
              <strong>{money(shown.revenue)}</strong>{label(shown)} · {plural(shown.count, 'booking')}
            </div>}
          </div>
          <div className="trend-labels" aria-hidden="true">{marks.map(index => <span key={index}>{label(buckets[index])}</span>)}</div>
        </div>
        <details className="trend-table">
          <summary>View as table</summary>
          <table className="admin-table"><thead><tr><th>Period</th><th>Bookings</th><th>Revenue</th></tr></thead>
            <tbody>{buckets.filter(bucket => bucket.count).map(bucket => <tr key={bucket.start}><td>{label(bucket)}</td><td>{bucket.count}</td><td>{fmt(bucket.revenue)}</td></tr>)}</tbody>
          </table>
        </details>
      </>}
    </div>
  )
}

export function Alerts({ bookings, catalog }) {
  const [expanded, setExpanded] = useState(false)
  const flagged = sailingLoads(bookings, catalog).filter(load => load.flag)
  const shown = expanded ? flagged : flagged.slice(0, 5)
  return (
    <div className="card">
      <h3><Icon name="alert-triangle" /> Availability alerts</h3>
      <p className="hint">Nearly full at {NEARLY_FULL}% of {SHIP_CAPACITY} places. Nearly empty under {NEARLY_EMPTY}% within {EMPTY_WINDOW_DAYS} days of departure.</p>
      {!flagged.length && <p className="muted small" style={{ marginTop: '.8rem' }}>No upcoming sailings need attention.</p>}
      <ul className="alert-list">
        {shown.map(load => <li key={load.route.id + load.date}>
          <span className={`pill ${load.flag === 'full' ? 'cancel' : 'pending'}`}>{load.flag === 'full' ? 'Nearly full' : 'Nearly empty'}</span>
          <div><strong>{load.route.name}</strong><span>{fmtDate(load.date)} · in {plural(load.daysOut, 'day')}</span></div>
          <span className="alert-load">{load.used} / {SHIP_CAPACITY} · {load.percent}%</span>
        </li>)}
      </ul>
      {flagged.length > 5 && <button type="button" className="btn btn-ghost btn-sm" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show fewer' : `Show all ${flagged.length}`}
      </button>}
    </div>
  )
}

/* ---------- editing a booking (rendered inside the shared dialog) ---------- */
export function EditBookingForm({ booking, bookings, catalog, onChange }) {
  const route = getRoute(booking.routeId)
  const dates = [...new Set([...openSailings(route, catalog), booking.date])].sort()
  const [values, setValues] = useState({ date: booking.date, cabinId: booking.cabinId, pax: booking.pax })
  const error = editError(booking, values, bookings, dates)
  const next = error ? null : applyEdit(booking, values, catalog.vouchers, catalog.pricing)
  const difference = next ? next.breakdown.total - booking.breakdown.total : 0

  useEffect(() => {
    onChange({ values, error })
  }, [values, error, onChange])

  const set = patch => setValues(current => ({ ...current, ...patch }))
  return (
    <div className="edit-form">
      <p><strong>{booking.guest.name}</strong> · {booking.routeName}</p>
      <div className="field">
        <label htmlFor="editDate">Sailing date</label>
        <select id="editDate" className="input" value={values.date} onChange={event => set({ date: event.target.value })}>
          {dates.map(date => <option key={date} value={date}>{fmtDate(date)}{isClosed(route.id, date, catalog) ? ' (closed)' : ''}</option>)}
        </select>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="editCabin">Cabin</label>
          <select id="editCabin" className="input" value={values.cabinId} onChange={event => set({ cabinId: event.target.value })}>
            {CABINS.map(cabin => <option key={cabin.id} value={cabin.id}>{cabin.name} · {money(cabin.rate)}/night</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="editPax">Guests</label>
          <input id="editPax" className="input" type="number" min={1} max={MAX_PAX} value={values.pax}
            onChange={event => set({ pax: event.target.value === '' ? '' : Number(event.target.value) })} />
        </div>
      </div>
      <p className="field-error" role="alert">{error}</p>
      {next && <div className="modal-total">
        <span>{difference ? `Was ${fmt(booking.breakdown.total)} · ${difference > 0 ? '+' : '−'}${fmt(Math.abs(difference))}` : 'Total unchanged'}</span>
        <strong>{fmt(next.breakdown.total)}</strong>
      </div>}
      <p className="hint">Add-ons, PWD discount and voucher stay on the booking.</p>
    </div>
  )
}

/* ---------- sailings: manifest ---------- */
export function ManifestSheet({ route, date, rows }) {
  const guests = rows.reduce((total, booking) => total + booking.pax, 0)
  return (
    <div className="manifest">
      <header><h4>{route.name}</h4><p>Departs {fmtDate(date)} · {plural(rows.length, 'booking')} · {plural(guests, 'guest')}</p></header>
      <div className="table-wrap">
        <table className="admin-table">
          <thead><tr><th>Cabin</th><th>Lead guest</th><th>Mobile</th><th>Guests</th><th>Add-ons</th><th>PWD</th><th>Reference</th></tr></thead>
          <tbody>{rows.map(booking => <tr key={booking.ref}>
            <td>{booking.cabinName}</td><td>{booking.guest.name}</td><td className="nowrap">{booking.guest.phone}</td><td>{booking.pax}</td>
            <td>{booking.addons.map(addon => addon.name).join(', ') || 'None'}</td><td>{booking.pwd ? 'Yes' : 'No'}</td><td className="ref">{booking.ref}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>
  )
}

export function Manifest({ bookings, catalog, onPrint }) {
  const options = sailingLoads(bookings, catalog, '').filter(load => load.used)
  const [selected, setSelected] = useState('')
  const key = options.some(load => `${load.route.id}|${load.date}` === selected) ? selected : options.length ? `${options[0].route.id}|${options[0].date}` : ''
  const [routeId, date] = key.split('|')
  const rows = key ? manifest(bookings, routeId, date) : []
  return (
    <div className="card">
      <h3><Icon name="users" /> Sailing manifest</h3>
      {!key ? <Empty icon="users"><p>No sailings have confirmed guests yet.</p></Empty> : <>
        <div className="admin-tools">
          <label htmlFor="manifestSailing" className="sr-only">Sailing</label>
          <select id="manifestSailing" className="input" value={key} onChange={event => setSelected(event.target.value)}>
            {options.map(load => <option key={load.route.id + load.date} value={`${load.route.id}|${load.date}`}>{load.route.name} · {fmtDate(load.date)} · {plural(load.used, 'guest')}</option>)}
          </select>
          <button type="button" className="btn btn-ghost" onClick={() => onPrint(<ManifestSheet route={getRoute(routeId)} date={date} rows={rows} />)}><Icon name="printer" /> Print</button>
        </div>
        <ManifestSheet route={getRoute(routeId)} date={date} rows={rows} />
      </>}
    </div>
  )
}

/* ---------- reviews ---------- */
function ReviewRow({ review, actions }) {
  const [reply, setReply] = useState(review.reply?.text || '')
  const [replying, setReplying] = useState(false)
  const pending = review.status === 'pending'
  return (
    <li className="mod-review">
      <div className="mod-top">
        <Stars rating={review.rating} /> <strong>{review.name}</strong> <span className="code">{review.ref}</span>
        <span className={`pill ${pending ? 'pending' : 'ok'}`}>{pending ? 'Pending' : 'Published'}</span>
      </div>
      <p>{review.text}</p>
      {review.photo && <img className="review-photo small" src={review.photo} alt={`Photo shared by ${review.name}`} />}
      <p className="hint">{routeName(review.routeId)} · {fmtDateTime(review.createdAt)}</p>
      {review.reply && !replying && <p className="mod-reply"><strong>Your reply</strong> {review.reply.text}</p>}
      {replying && <div className="field">
        <label htmlFor={`reply-${review.id}`}>Public reply</label>
        <textarea id={`reply-${review.id}`} className="input" rows={3} maxLength={400} value={reply} onChange={event => setReply(event.target.value)} />
      </div>}
      <div className="row-actions">
        {pending && <button type="button" className="btn btn-sm" onClick={() => actions.onApproveReview(review)}><Icon name="check" /> Approve</button>}
        {replying ? <>
          <button type="button" className="btn btn-sm" onClick={() => { actions.onReplyReview(review, reply.trim()); setReplying(false) }}>Save reply</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setReply(review.reply?.text || ''); setReplying(false) }}>Cancel</button>
        </> : <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReplying(true)}><Icon name="message" /> {review.reply ? 'Edit reply' : 'Reply'}</button>}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => actions.onDeleteReview(review)}><Icon name="trash" /> Remove</button>
      </div>
    </li>
  )
}

export function ReviewModeration({ reviews, actions }) {
  const pending = reviews.filter(review => review.status === 'pending')
  const published = reviews.filter(review => review.status !== 'pending')
  return (
    <div className="card">
      <h3><Icon name="star" /> Guest reviews</h3>
      <p className="hint">New reviews stay hidden until approved.</p>
      {!reviews.length && <Empty icon="star"><p>No guest reviews yet.</p></Empty>}
      {pending.length > 0 && <><h4 className="mod-title">Waiting for approval ({pending.length})</h4>
        <ul className="mod-list">{pending.map(review => <ReviewRow key={review.id} review={review} actions={actions} />)}</ul></>}
      {published.length > 0 && <><h4 className="mod-title">Published ({published.length})</h4>
        <ul className="mod-list">{published.map(review => <ReviewRow key={review.id} review={review} actions={actions} />)}</ul></>}
    </div>
  )
}

/* ---------- settings: vouchers and sailing dates ---------- */
function Vouchers({ catalog, actions }) {
  const [code, setCode] = useState('')
  const [type, setType] = useState('percent')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  function add(event) {
    event.preventDefault()
    const problem = actions.onAddVoucher(code.trim().toUpperCase(), type, Number(amount))
    setError(problem)
    if (problem) return
    setCode('')
    setAmount('')
  }
  return (
    <div className="card">
      <h3><Icon name="ticket" /> Voucher codes</h3>
      <ul className="setting-list">
        {Object.entries(catalog.vouchers).map(([name, voucher]) => <li key={name} className={voucher.active ? '' : 'is-off'}>
          <div><span className="code">{name}</span><span>{voucherLabel(voucher)}</span></div>
          <span className={`pill ${voucher.active ? 'ok' : 'cancel'}`}>{voucher.active ? 'Active' : 'Disabled'}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => actions.onToggleVoucher(name)}>{voucher.active ? 'Disable' : 'Enable'}</button>
        </li>)}
      </ul>
      <form className="setting-form" onSubmit={add} noValidate>
        <div className="field"><label htmlFor="newVoucher">New code</label>
          <input id="newVoucher" className="input" value={code} maxLength={16} placeholder="ISLAND25" autoComplete="off" style={{ textTransform: 'uppercase' }} onChange={event => setCode(event.target.value)} /></div>
        <div className="field"><label htmlFor="newVoucherType">Type</label>
          <select id="newVoucherType" className="input" value={type} onChange={event => setType(event.target.value)}><option value="percent">Percent off</option><option value="fixed">Pesos off</option></select></div>
        <div className="field"><label htmlFor="newVoucherAmount">{type === 'percent' ? 'Percent' : 'Amount (₱)'}</label>
          <input id="newVoucherAmount" className="input" type="number" min={1} value={amount} onChange={event => setAmount(event.target.value)} /></div>
        <button type="submit" className="btn"><Icon name="plus" /> Add voucher</button>
      </form>
      <p className="field-error" role="alert">{error}</p>
    </div>
  )
}

function Sailings({ catalog, bookings, actions }) {
  const [routeId, setRouteId] = useState(ROUTES[0].id)
  const [date, setDate] = useState('')
  const [error, setError] = useState('')
  const route = getRoute(routeId)
  function add(event) {
    event.preventDefault()
    const problem = actions.onAddSailing(routeId, date)
    setError(problem)
    if (!problem) setDate('')
  }
  return (
    <div className="card">
      <h3><Icon name="calendar" /> Sailing dates</h3>
      <div className="field" style={{ marginBottom: '1rem' }}>
        <label htmlFor="sailingRoute">Voyage</label>
        <select id="sailingRoute" className="input" value={routeId} onChange={event => { setRouteId(event.target.value); setError('') }}>
          {ROUTES.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </div>
      <ul className="setting-list">
        {allSailings(route, catalog).map(day => {
          const closed = isClosed(routeId, day, catalog)
          const booked = bookings.filter(booking => booking.status === 'Confirmed' && booking.routeId === routeId && booking.date === day).length
          return <li key={day} className={closed ? 'is-off' : ''}>
            <div><strong>{fmtDate(day)}</strong><span>{booked ? `${plural(booked, 'confirmed booking')} stay valid` : 'No bookings'}</span></div>
            <span className={`pill ${closed ? 'cancel' : 'ok'}`}>{closed ? 'Closed' : 'Open'}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => actions.onToggleSailing(routeId, day)}>{closed ? 'Reopen' : 'Close'}</button>
          </li>
        })}
      </ul>
      <form className="setting-form" onSubmit={add} noValidate>
        <div className="field"><label htmlFor="newSailing">New sailing date</label>
          <input id="newSailing" className="input" type="date" min={today()} value={date} onChange={event => setDate(event.target.value)} /></div>
        <button type="submit" className="btn"><Icon name="plus" /> Add date</button>
      </form>
      <p className="field-error" role="alert">{error}</p>
    </div>
  )
}

export function Settings(props) {
  return <div className="admin-grid settings-grid"><Vouchers {...props} /><Sailings {...props} /></div>
}

/* ---------- activity log ---------- */
export function ActivityLog({ activity }) {
  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()
  const matches = activity.filter(entry => [entry.action, entry.detail, entry.actor].some(value => value.toLowerCase().includes(query)))
  return (
    <div className="card">
      <h3><Icon name="clipboard" /> Activity log</h3>
      <div className="admin-tools"><Search id="activitySearch" label="Search activity" placeholder="Action, reference, or person" value={search} onChange={setSearch} /></div>
      <p className="search-meta" aria-live="polite">Showing {matches.length} of {activity.length} entries. Recorded in this browser from now on.</p>
      {!matches.length && <Empty icon="clipboard"><p>{activity.length ? 'Nothing matches that search.' : 'Nothing recorded yet.'}</p></Empty>}
      <ol className="activity">
        {matches.map(entry => <li key={entry.id}>
          <time dateTime={entry.at}>{fmtDateTime(entry.at)}</time>
          <div><strong>{entry.action}</strong><span>{entry.detail}</span></div>
          <span className="by">{entry.actor}</span>
        </li>)}
      </ol>
    </div>
  )
}
