import { useEffect, useRef, useState } from 'react'
import { onSailing, sailingLoads, today } from './admin.js'
import { CABINS, fmt, fmtDate, fmtDateTime, plural, toDate } from './domain.js'
import { amountPaid, monthGrid, roomsOf } from './trip.js'
import { Empty, Icon } from './ui.jsx'

const money = amount => fmt(amount).replace('.00', '')

/* ---------- check-in at the pier ---------- */
function Scanner({ onFound, onClose }) {
  const video = useRef(null)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    let stream = null
    let timer = null
    let stopped = false
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(media => {
      if (stopped) return media.getTracks().forEach(track => track.stop())
      stream = media
      video.current.srcObject = media
      video.current.play().catch(() => {})
      timer = setInterval(() => {
        detector.detect(video.current).then(codes => { if (codes[0]) onFound(codes[0].rawValue) }).catch(() => {})
      }, 350)
    }).catch(() => setProblem('The camera isn’t available. Type the reference instead.'))
    return () => {
      stopped = true
      clearInterval(timer)
      stream?.getTracks().forEach(track => track.stop())
    }
  }, [onFound])
  return (
    <div className="scanner">
      {problem ? <p className="field-error">{problem}</p> : <video ref={video} muted playsInline aria-label="Camera preview for scanning a boarding pass" />}
      <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Stop scanning</button>
    </div>
  )
}

export function CheckIn({ bookings, onCheckIn }) {
  const [query, setQuery] = useState('')
  const [scanning, setScanning] = useState(false)
  const canScan = typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices
  const text = query.trim().toLowerCase()
  const matches = text.length < 2 ? [] : bookings.filter(booking =>
    booking.ref.toLowerCase() === text || booking.ref.toLowerCase().endsWith(text) || booking.guest.name.toLowerCase().includes(text)).slice(0, 5)
  const sailing = matches[0]
  const aboard = sailing ? onSailing(bookings, sailing.routeId, sailing.date) : []
  const boarded = aboard.filter(booking => booking.checkedInAt)
  const count = list => list.reduce((total, booking) => total + booking.pax, 0)
  return (
    <div className="card checkin">
      <h3><Icon name="ticket" /> Check-in</h3>
      <div className="checkin-find">
        <div className="field">
          <label htmlFor="checkinRef">Booking reference or guest name</label>
          <input id="checkinRef" className="input" type="text" autoComplete="off" placeholder="ARC-20261205-AB12, the last 4 characters, or a name"
            value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        {canScan && !scanning && <button type="button" className="btn btn-ghost" onClick={() => setScanning(true)}><Icon name="maximize" /> Scan boarding pass</button>}
      </div>
      {scanning && <Scanner onClose={() => setScanning(false)} onFound={value => { setQuery(value); setScanning(false) }} />}
      {text.length >= 2 && !matches.length && <Empty icon="search" title="No booking found"><p>Check the reference on the boarding pass.</p></Empty>}
      <div className="checkin-list">
        {matches.map(booking => {
          const cancelled = booking.status === 'Cancelled'
          const due = booking.breakdown.total - amountPaid(booking)
          const rooms = cancelled ? [] : roomsOf(booking, bookings)
          return (
            <div key={booking.ref} className={`checkin-card${booking.checkedInAt ? ' in' : ''}${cancelled ? ' is-cancelled' : ''}`}>
              <div>
                <span className="ref">{booking.ref}</span>
                <strong>{booking.guest.name}</strong>
                <span>{booking.routeName} · {fmtDate(booking.date)}</span>
                <span>{booking.cabinName}{rooms.length > 0 && ` ${rooms.join(', ')}`} · {plural(booking.pax, 'guest')}{booking.pwd ? ' · PWD ID to verify' : ''}</span>
                {due > 0 && !cancelled && <span className="pill pending">Collect {fmt(due)} before boarding</span>}
              </div>
              {cancelled ? <span className="pill cancel">Cancelled</span>
                : booking.checkedInAt ? <div className="checkin-done"><span className="pill ok"><Icon name="check" /> Boarded {fmtDateTime(booking.checkedInAt)}</span>
                  <button type="button" className="text-link" onClick={() => onCheckIn(booking, false)}>Undo</button></div>
                  : <button type="button" className="btn" onClick={() => onCheckIn(booking, true)}><Icon name="check" /> Check in {plural(booking.pax, 'guest')}</button>}
            </div>
          )
        })}
      </div>
      {sailing && sailing.status === 'Confirmed' && <div className="checkin-progress">
        <div className="occ-label"><strong>{sailing.routeName} · {fmtDate(sailing.date)}</strong><span>{count(boarded)} of {count(aboard)} guests boarded</span></div>
        <div className="bar" role="progressbar" aria-label="Guests boarded" aria-valuemin={0} aria-valuemax={count(aboard)} aria-valuenow={count(boarded)}>
          <span style={{ width: `${count(aboard) ? count(boarded) / count(aboard) * 100 : 0}%` }} />
        </div>
      </div>}
    </div>
  )
}

/* ---------- occupancy calendar ---------- */
export function OccupancyCalendar({ bookings, catalog }) {
  const loads = sailingLoads(bookings, catalog, '0000-01-01')
  const start = toDate(loads.find(item => item.date >= today())?.date || today())
  const [cursor, setCursor] = useState({ year: start.getFullYear(), month: start.getMonth() })
  const title = new Date(cursor.year, cursor.month, 1).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })
  const move = step => setCursor(({ year, month }) => {
    const next = new Date(year, month + step, 1)
    return { year: next.getFullYear(), month: next.getMonth() }
  })
  return (
    <div className="card">
      <h3><Icon name="calendar" /> Occupancy calendar</h3>
      <div className="cal-head">
        <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => move(-1)}><Icon name="arrow-left" /></button>
        <strong aria-live="polite">{title}</strong>
        <button type="button" className="icon-btn" aria-label="Next month" onClick={() => move(1)}><Icon name="arrow-right" /></button>
        <p className="cal-legend" aria-hidden="true"><span><i className="low" /> Under 50%</span><span><i className="mid" /> 50 to 79%</span><span><i className="high" /> 80% and up</span><span><i className="closed" /> Closed</span></p>
      </div>
      <div className="cal" role="grid" aria-label={`Sailings in ${title}`}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <span key={day} className="cal-dow" role="columnheader">{day}</span>)}
        {monthGrid(cursor.year, cursor.month).map((day, index) => (
          <div key={day || `blank-${index}`} className={`cal-day${day === today() ? ' today' : ''}${day ? '' : ' blank'}`} role="gridcell">
            {day && <span className="cal-num">{Number(day.slice(8))}</span>}
            {day && loads.filter(item => item.date === day).map(item => (
              <span key={item.route.id} className={`cal-sail ${item.closed ? 'closed' : item.percent >= 80 ? 'high' : item.percent >= 50 ? 'mid' : 'low'}`}
                title={`${item.route.name}: ${item.used} of ${CABINS.reduce((total, cabin) => total + cabin.capacity, 0)} guests`}>
                <b>{item.route.ports.at(-1) === item.route.ports[0] ? 'Loop' : item.route.ports.at(-1)}</b> {item.percent}%
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- pricing rules ---------- */
export function PricingSettings({ catalog, bookings, actions }) {
  const { earlyBird, sailings } = catalog.pricing
  const [days, setDays] = useState(String(earlyBird.days))
  const [percent, setPercent] = useState(String(earlyBird.percent))
  const upcoming = sailingLoads(bookings, catalog)
  const saveEarly = patch => actions.onEarlyBird({ ...earlyBird, days: Math.min(365, Math.max(1, Math.round(Number(days)) || 60)), percent: Math.min(50, Math.max(1, Math.round(Number(percent)) || 10)), ...patch })
  return (
    <div className="card pricing">
      <h3><Icon name="percent" /> Pricing rules</h3>
      <div className="pricing-early">
        <label className="check-row" htmlFor="earlyOn">
          <input id="earlyOn" type="checkbox" checked={earlyBird.active} onChange={event => saveEarly({ active: event.target.checked })} />
          <span>Early booking discount</span>
        </label>
        <div className="field"><label htmlFor="earlyPercent">Percent off the fare</label>
          <input id="earlyPercent" className="input" type="number" min="1" max="50" value={percent} onChange={event => setPercent(event.target.value)} onBlur={() => saveEarly({})} /></div>
        <div className="field"><label htmlFor="earlyDays">Days before sailing</label>
          <input id="earlyDays" className="input" type="number" min="1" max="365" value={days} onChange={event => setDays(event.target.value)} onBlur={() => saveEarly({})} /></div>
      </div>
      <p className="hint">Applies to new bookings made at least that many days before the sailing date.</p>
      <h4 className="pricing-title">Price per sailing</h4>
      <div className="table-wrap">
        <table className="admin-table">
          <thead><tr><th>Sailing</th><th>Booked</th><th>Adjust fares</th><th>Interior, per night</th></tr></thead>
          <tbody>
            {upcoming.map(item => {
              const key = `${item.route.id}|${item.date}`
              const adjust = sailings[key] || 0
              return (
                <tr key={key}>
                  <td>{item.route.name}<span className="sub">{fmtDate(item.date)}</span></td>
                  <td>{item.percent}%</td>
                  <td>
                    <label htmlFor={`rate-${key}`} className="sr-only">Percent adjustment for {item.route.name} on {fmtDate(item.date)}</label>
                    <select id={`rate-${key}`} className="input" value={adjust} onChange={event => actions.onSailingRate(item.route, item.date, Number(event.target.value))}>
                      {[-30, -20, -10, 0, 10, 20, 30, 50].map(value => <option key={value} value={value}>{value === 0 ? 'Standard' : `${value > 0 ? '+' : '−'}${Math.abs(value)}%`}</option>)}
                    </select>
                  </td>
                  <td className="nowrap">{money(CABINS[0].rate * (1 + adjust / 100))}</td>
                </tr>
              )
            })}
            {!upcoming.length && <tr><td colSpan={4}><p className="muted small">No upcoming sailings.</p></td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
