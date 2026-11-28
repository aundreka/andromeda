import { bookedVia, fmt, fmtDate, fmtDateTime, plural } from './domain.js'
import { Breakdown, Icon } from './ui.jsx'

export default function Receipt({ booking, animate = false }) {
  const { ref, status, guest, routeName, ports, nights, date, returnDate, cabinName, pax, addons, pwdId, pwd, createdAt, cancelledAt, breakdown, payment, refund, rooms, changeFee } = booking
  const cancelled = status === 'Cancelled'
  const maskedId = pwdId ? '•'.repeat(Math.max(0, pwdId.length - 4)) + pwdId.slice(-4) : ''
  return (
    <article className={`receipt${animate ? ' print-in' : ''}`} aria-label={`Booking receipt ${ref}`}>
      <header className="r-head">
        <div className="r-brand">
          <span className="logo" aria-hidden="true"><Icon name="brand" className="brand" /></span>
          <div><h3>Andromeda Royalty Cruise</h3><p>Booking receipt</p></div>
        </div>
        <div className="r-ref"><span>Reference</span><strong>{ref}</strong></div>
      </header>
      {cancelled && <div className="r-stamp">CANCELLED</div>}
      <p className="r-meta">Booked on {fmtDateTime(createdAt)} · {bookedVia(booking)} · Status:{' '}
        <span className={`r-status${cancelled ? ' cancelled' : ''}`}>{status}</span>
        {cancelled && cancelledAt && ` · Cancelled on ${fmtDateTime(cancelledAt)}`}</p>
      <section className="r-grid">
        <div><h5><Icon name="user" /> Lead guest</h5><p>{guest.name}<br />{guest.email}<br />{guest.phone}</p></div>
        <div><h5><Icon name="ship" /> Voyage</h5><p>{routeName}<br />{ports.join(' → ')}<br />{plural(nights, 'night')}</p></div>
        <div><h5><Icon name="calendar" /> Schedule</h5><p>Departs {fmtDate(date)}<br />Returns {fmtDate(returnDate)}</p></div>
        <div><h5><Icon name="bed" /> Accommodation</h5><p>{cabinName} cabin{rooms?.length > 0 && ` ${rooms.join(', ')}`}<br />{plural(pax, 'guest')}</p></div>
      </section>
      <div className="r-block">
        <h5>Add-ons (per guest)</h5>
        <p>{addons.length ? addons.map(addon => `${addon.name} (${fmt(addon.price)})`).join(', ') : 'None'}</p>
      </div>
      {pwd && <div className="r-block"><h5>PWD discount</h5><p>PWD ID: {maskedId}. Bring the physical ID to check-in.</p></div>}
      <Breakdown fare={breakdown} />
      {(payment || refund || changeFee > 0) && <div className="r-block">
        <h5>Payment</h5>
        <p>
          {payment && (payment.status === 'Paid' ? `Paid with ${payment.label}${payment.detail ? ` ${payment.detail}` : ''}.` : `Unpaid. ${fmt(payment.amount)} is due at the pier.`)}
          {changeFee > 0 && ` Date change fees: ${fmt(changeFee)}.`}
          {refund && ` Refunded ${fmt(refund.amount)} after a ${fmt(refund.fee)} cancellation fee.`}
        </p>
      </div>}
      <p className="r-foot">Arrive at the port at least 2 hours before departure. Bring this receipt and a valid ID.</p>
    </article>
  )
}
