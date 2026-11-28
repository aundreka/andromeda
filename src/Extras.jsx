import { useEffect, useRef, useState } from 'react'
import { addDays, CABINS, fmt, fmtDate, plural } from './domain.js'
import { getArea } from './tourAreas.js'
import { CABIN_DETAILS, cancelTerms, CHANGE_CUTOFF_DAYS, CHANGE_FEE, daysUntil, DECKS, ITINERARY, PAYMENT_METHODS, paymentErrors, roomClass, roomsTaken } from './trip.js'
import { FieldError, Icon } from './ui.jsx'
import { mountWalkthrough } from './walkthrough.js'

const price = amount => fmt(amount).replace('.00', '')

/* ---------- day-by-day itinerary ---------- */
export function Itinerary({ route, date }) {
  return (
    <ol className="timeline">
      {ITINERARY[route.id].map((day, index) => (
        <li key={index}>
          <span className="timeline-day">Day {index + 1}{date && <small>{fmtDate(addDays(date, index)).replace(/, \d{4}$/, '')}</small>}</span>
          <div><strong>{day.port}</strong><span>{day.time}</span><p>{day.note}</p></div>
        </li>
      ))}
    </ol>
  )
}

/* ---------- cabin comparison ---------- */
export function CompareCabins({ route }) {
  const rows = [
    ['Size', cabin => `${CABIN_DETAILS[cabin.id].size} m²`],
    ['Bed', cabin => CABIN_DETAILS[cabin.id].bed],
    ['View', cabin => CABIN_DETAILS[cabin.id].view],
    ['Sleeps', () => '2 per cabin'],
    ['Per guest, per night', cabin => price(cabin.rate)],
    ...(route ? [[`Per guest, ${plural(route.nights, 'night')}`, cabin => price(cabin.rate * route.nights)]] : []),
  ]
  return (
    <div className="table-wrap">
      <table className="compare">
        <thead><tr><td></td>{CABINS.map(cabin => <th key={cabin.id} scope="col">{cabin.name}</th>)}</tr></thead>
        <tbody>
          {rows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th>{CABINS.map(cabin => <td key={cabin.id}>{value(cabin)}</td>)}</tr>)}
          <tr><th scope="row">Included</th>{CABINS.map(cabin => (
            <td key={cabin.id}><ul>{CABIN_DETAILS[cabin.id].perks.map(perk => <li key={perk}><Icon name="check" /> {perk}</li>)}</ul></td>
          ))}</tr>
        </tbody>
      </table>
    </div>
  )
}

/* ---------- deck plan ---------- */
export function DeckPlan({ bookings, routeId, date, cabinId, selected, onSelect }) {
  const taken = roomsTaken(bookings, routeId, date)
  return (
    <div className="deck-plan">
      <p className="deck-legend" aria-hidden="true">
        <span><i className="free" /> Available</span><span><i className="picked" /> Your cabin</span><span><i className="taken" /> Taken</span><span><i /> Other classes</span>
        <span className="bow">Bow <Icon name="arrow-right" /></span>
      </p>
      {DECKS.filter(deck => deck.rows.flat().some(cell => cell.room && roomClass(cell.room) === cabinId)).map(deck => (
        <div key={deck.name} className="deck">
          <h5>{deck.name}</h5>
          <div className="deck-hull" role="group" aria-label={deck.name}>
            {deck.rows.map((row, index) => (
              <div key={index} className="deck-row">
                {row.map(cell => {
                  const style = { gridColumn: `span ${cell.span}` }
                  if (!cell.room) return <span key={cell.label} className="deck-area" style={style}>{cell.label}</span>
                  const mine = roomClass(cell.room) === cabinId
                  const busy = taken.has(cell.room)
                  const state = !mine ? 'other' : busy ? 'taken' : cell.room === selected ? 'picked' : 'free'
                  return (
                    <button key={cell.room} type="button" className={`deck-room ${state}`} style={style} disabled={!mine || busy}
                      aria-pressed={cell.room === selected} aria-label={`Cabin ${cell.room}, ${state === 'other' ? 'another class' : state === 'taken' ? 'taken' : 'available'}`}
                      onClick={() => onSelect(cell.room === selected ? null : cell.room)}>{cell.room}</button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------- 3D look inside one cabin class ---------- */
export function CabinPreview({ cabinId }) {
  const viewer = useRef(null)
  const [viewId, setViewId] = useState(null)
  const rooms = useRef(null)
  const area = getArea(cabinId)
  useEffect(() => {
    rooms.current = mountWalkthrough(viewer.current, { onView: setViewId })
    rooms.current.setArea(cabinId, true)
    return () => rooms.current.dispose()
  }, [cabinId])
  return (
    <div className="tour cabin-preview">
      <div className="viewer walk-viewer" ref={viewer}>
        <canvas data-walk="canvas" tabIndex="0" role="img" aria-label={`3D walkthrough of the ${area.name}. Drag or use the arrow keys to look around.`}></canvas>
        <div className="viewer-labels" data-walk="labels" aria-hidden="true"></div>
        <div className="walk-fade" aria-hidden="true"></div>
        <div className="viewer-loading" data-walk="loading" role="status">
          <div className="compass"><div className="ring"></div><div className="ring two"></div><div className="core"><Icon name="footprints" /></div></div>
          <p>Stepping inside…</p>
        </div>
        <div className="viewer-hint" data-walk="hint"><Icon name="move" /> Drag to look · Tap a marker to walk</div>
        <div className="viewer-controls" role="toolbar" aria-label="Walkthrough controls">
          <button type="button" data-walk="reset" aria-label="Return to the start" title="Return to the start"><Icon name="rotate-ccw" /></button>
          <button type="button" data-walk="full" aria-label="Full screen" title="Full screen"><Icon name="maximize" /></button>
        </div>
        <div className="viewer-fallback hidden" data-walk="fallback">
          <span className="empty-ic"><Icon name="alert-triangle" /></span>
          <h4>The walkthrough couldn’t load</h4>
        </div>
      </div>
      <div className="walk-views" role="group" aria-label="Walk to">
        {area.views.map(view => (
          <button key={view.id} type="button" aria-pressed={view.id === viewId} onClick={() => rooms.current.goTo(view.id)}>{view.label}</button>
        ))}
      </div>
    </div>
  )
}

/* ---------- payment ---------- */
// Reports its state through `form.current`, so the dialog's confirm button can validate before closing.
export function PaymentForm({ total, form }) {
  const [method, setMethod] = useState('gcash')
  const [fields, setFields] = useState({})
  const [errors, setErrors] = useState({})
  const kind = PAYMENT_METHODS.find(item => item.id === method).kind
  useEffect(() => {
    form.current = {
      method, fields,
      check() {
        const found = paymentErrors(method, fields)
        setErrors(found)
        const first = Object.keys(found)[0]
        if (first) document.getElementById(first)?.focus()
        return !first
      },
    }
  })
  const input = (id, key, label, props = {}) => (
    <div className={`field${props.full ? ' full' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input id={id} className={`input${errors[id] ? ' invalid' : ''}`} value={fields[key] || ''} aria-invalid={errors[id] ? true : undefined}
        aria-describedby={`${id}-error`} type="text" inputMode={props.inputMode || 'numeric'} autoComplete={props.autoComplete || 'off'}
        placeholder={props.placeholder} maxLength={props.maxLength}
        onChange={event => { setFields({ ...fields, [key]: event.target.value }); setErrors({ ...errors, [id]: '' }) }} />
      <FieldError id={id} error={errors[id]} />
    </div>
  )
  return (
    <div className="pay">
      <div className="modal-total"><span>Amount due</span><strong>{fmt(total)}</strong></div>
      <div className="pay-methods" role="radiogroup" aria-label="Payment method">
        {PAYMENT_METHODS.map(item => (
          <label key={item.id} className={`pay-method ${item.id}`}>
            <input type="radio" name="pay-method" value={item.id} checked={method === item.id} onChange={() => { setMethod(item.id); setErrors({}) }} />
            <span><strong>{item.name}</strong><small>{item.hint}</small></span>
          </label>
        ))}
      </div>
      {kind === 'wallet' && <div className="form-grid">
        {input('payMobile', 'mobile', 'Wallet mobile number', { placeholder: '09XXXXXXXXX', maxLength: 11, autoComplete: 'tel' })}
        {input('payCode', 'code', '6-digit code', { placeholder: '••••••', maxLength: 6, autoComplete: 'one-time-code' })}
      </div>}
      {kind === 'card' && <div className="form-grid">
        {input('payNumber', 'number', 'Card number', { full: true, placeholder: '0000 0000 0000 0000', maxLength: 23, autoComplete: 'cc-number' })}
        {input('payHolder', 'holder', 'Name on card', { full: true, inputMode: 'text', autoComplete: 'cc-name' })}
        {input('payExpiry', 'expiry', 'Expiry', { placeholder: 'MM/YY', maxLength: 7, autoComplete: 'cc-exp' })}
        {input('payCvv', 'cvv', 'CVV', { placeholder: '•••', maxLength: 4, autoComplete: 'cc-csc' })}
      </div>}
      {kind === 'later' && <p className="hint">Your cabin is held. Pay {fmt(total)} in cash or by card at the pier on boarding day.</p>}
    </div>
  )
}

/* ---------- boarding pass ---------- */
export async function qrCode(text) {
  const { toDataURL } = await import('qrcode')
  return toDataURL(text, { margin: 1, width: 240, color: { dark: '#113f37', light: '#ffffff' } })
}

export function useQr(text) {
  const [image, setImage] = useState(null)
  useEffect(() => {
    let live = true
    qrCode(text).then(url => { if (live) setImage({ text, url }) }).catch(() => {})
    return () => { live = false }
  }, [text])
  return image?.text === text ? image.url : null
}

export function BoardingPass({ booking, rooms, qr }) {
  const loaded = useQr(booking.ref)
  const code = qr || loaded
  return (
    <article className="pass" aria-label={`Boarding pass ${booking.ref}`}>
      <div className="pass-main">
        <header><Icon name="brand" /><div><strong>Andromeda Royalty Cruise</strong><span>Boarding pass</span></div></header>
        <h4>{booking.routeName}</h4>
        <p className="pass-ports">{booking.ports.join(' → ')}</p>
        <dl>
          <div><dt>Lead guest</dt><dd>{booking.guest.name}</dd></div>
          <div><dt>Guests</dt><dd>{booking.pax}</dd></div>
          <div><dt>Departs</dt><dd>{fmtDate(booking.date)}</dd></div>
          <div><dt>Returns</dt><dd>{fmtDate(booking.returnDate)}</dd></div>
          <div><dt>Cabin</dt><dd>{booking.cabinName}{rooms.length > 0 && ` · ${rooms.join(', ')}`}</dd></div>
          <div><dt>Payment</dt><dd>{booking.payment ? `${booking.payment.status} · ${booking.payment.label}` : 'Paid'}</dd></div>
        </dl>
        <p className="pass-note">Boarding closes 2 hours before departure. Bring a valid ID.</p>
      </div>
      <div className="pass-stub">
        {code ? <img src={code} alt={`QR code for booking ${booking.ref}`} width="120" height="120" /> : <span className="pass-qr" />}
        <strong>{booking.ref}</strong>
        <span>Show this at the pier</span>
      </div>
    </article>
  )
}

/* ---------- cancel and change, with their fees ---------- */
export function CancelTerms({ booking, today, form, editable }) {
  const terms = cancelTerms(booking, today)
  const [refund, setRefund] = useState(String(terms.refund))
  useEffect(() => { form.current = { refund: Math.min(terms.paid, Math.max(0, Number(refund) || 0)), fee: terms.fee } })
  return (
    <div className="terms">
      <p>Booking <strong className="code">{booking.ref}</strong> for <strong>{booking.guest.name}</strong> ({booking.routeName}, {fmtDate(booking.date)}) will be cancelled and its cabin released. This can’t be undone.</p>
      <dl>
        <div><dt>Sailing in</dt><dd>{terms.sailed ? 'Already sailed' : plural(terms.days, 'day')}</dd></div>
        <div><dt>Paid</dt><dd>{fmt(terms.paid)}</dd></div>
        <div><dt>Cancellation fee ({terms.percent}%)</dt><dd>{fmt(terms.fee)}</dd></div>
        <div className="total"><dt>Refund</dt><dd>{editable
          ? <><label htmlFor="refundAmount" className="sr-only">Refund amount</label><input id="refundAmount" className="input" type="number" min="0" max={terms.paid} step="0.01" value={refund} onChange={event => setRefund(event.target.value)} /></>
          : fmt(terms.refund)}</dd></div>
      </dl>
      <p className="hint">Free until 30 days before sailing, then 20%, and 50% in the final week.</p>
    </div>
  )
}

export function ChangeDateForm({ booking, dates, today, quote, form }) {
  const options = dates.filter(day => day !== booking.date && daysUntil(day, today) >= CHANGE_CUTOFF_DAYS)
  const [date, setDate] = useState(options[0] || '')
  const next = date ? quote(date) : null
  const difference = next ? next.breakdown.total - booking.breakdown.total : 0
  useEffect(() => { form.current = { date, next } })
  if (!options.length) return <p>No other sailings of this voyage are open for changes right now.</p>
  return (
    <div className="terms">
      <div className="field">
        <label htmlFor="changeDate">New sailing date</label>
        <select id="changeDate" className="input" value={date} onChange={event => setDate(event.target.value)}>
          {options.map(day => <option key={day} value={day}>{fmtDate(day)}</option>)}
        </select>
      </div>
      <dl>
        <div><dt>Current sailing</dt><dd>{fmtDate(booking.date)}</dd></div>
        <div><dt>Fare difference</dt><dd>{difference < 0 ? '−' : ''}{fmt(Math.abs(difference))}</dd></div>
        <div><dt>Change fee</dt><dd>{fmt(CHANGE_FEE)}</dd></div>
        <div className="total"><dt>{difference + CHANGE_FEE >= 0 ? 'To pay' : 'Refund'}</dt><dd>{fmt(Math.abs(difference + CHANGE_FEE))}</dd></div>
      </dl>
      <p className="hint">Dates can be changed up to {CHANGE_CUTOFF_DAYS} days before sailing. Your cabin class, guests and add-ons stay the same.</p>
    </div>
  )
}
