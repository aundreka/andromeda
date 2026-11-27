import { useState } from 'react'
import { inRange, resolveRange, toCsv, today, trend } from './admin.js'
import { ActivityLog, Alerts, DateRange, Manifest, ReviewModeration, Settings, TrendChart } from './AdminTools.jsx'
import { bookedBy, CABINS, fmt, fmtDate, getRoute, plural, remaining, ROUTES, toDate } from './domain.js'
import { ReviewForm, ReviewList } from './Reviews.jsx'
import { Empty, Highlight, Icon, Search } from './ui.jsx'

function BookingStatus({ booking }) {
  return <span className={`pill ${booking.status === 'Cancelled' ? 'cancel' : 'ok'}`}>{booking.status}</span>
}

export function MyBookings({ visible, bookings, onStart, onView, reviews, onReview }) {
  const [search, setSearch] = useState('')
  const query = search.trim()
  const normalized = query.toLowerCase()
  const matches = bookings.filter(booking => [booking.ref, booking.guest.name].some(value => value.toLowerCase().includes(normalized)))
  const tokens = normalized.split(/\s+/).filter(Boolean)
  function clear() {
    setSearch('')
    document.getElementById('bookingSearch').focus()
  }
  return (
    <section id="view-bookings" className={visible ? '' : 'hidden'} role="tabpanel" aria-labelledby="tab-bookings">
      <div className="bookings-head">
        <div><h2>My bookings</h2><p className="muted">Saved on this device.</p></div>
      </div>
      <div className="bookings-tools">
        <Search id="bookingSearch" label="Search bookings" placeholder="Reference or guest name" value={search} onChange={setSearch} />
      </div>
      <p className="search-meta" id="bookingMeta" aria-live="polite">
        {bookings.length > 0 && (query ? `${matches.length} of ${plural(bookings.length, 'booking')} match “${query}”` : `${plural(bookings.length, 'booking')} saved`)}
      </p>
      <div className="booking-list" id="bookingList">
        {!bookings.length && <Empty icon="clipboard" title="No bookings yet">
          <button type="button" className="btn btn-sm" data-action="start" onClick={onStart}>Book a cruise</button>
        </Empty>}
        {bookings.length > 0 && !matches.length && <Empty icon="search" title="No bookings found">
          <p>Try another reference or name.</p>
          <button type="button" className="btn btn-ghost btn-sm" data-action="clear-search" onClick={clear}>Clear search</button>
        </Empty>}
        {matches.map(booking => {
          const cancelled = booking.status === 'Cancelled'
          return <div key={booking.ref} className={`booking-row${cancelled ? ' is-cancelled' : ''}`}>
            <div><div className="ref"><Highlight text={booking.ref} tokens={tokens} /></div><div className="sub"><Highlight text={booking.guest.name} tokens={tokens} /></div></div>
            <div><div>{booking.routeName}</div><div className="sub">{fmtDate(booking.date)} · {booking.cabinName} · {plural(booking.pax, 'guest')}</div></div>
            <div className="amt">{fmt(booking.breakdown.total)}</div>
            <div><BookingStatus booking={booking} /></div>
            <div className="row-actions">
              <button type="button" className="btn btn-ghost btn-sm" data-action="view" data-ref={booking.ref} onClick={() => onView(booking)}><Icon name="eye" /> View</button>
            </div>
          </div>
        })}
      </div>
      <div className="reviews-block">
        <h2>Reviews</h2>
        <div className="card">
          <h3><Icon name="star" /> Write a review</h3>
          <ReviewForm bookings={bookings} reviews={reviews} onSubmit={onReview} />
          {reviews.filter(review => review.status === 'pending').map(review => (
            <p key={review.id} className="review-pending"><span className="pill pending">Awaiting approval</span> {review.text}</p>
          ))}
        </div>
        <ReviewList reviews={reviews} />
      </div>
    </section>
  )
}

function Metrics({ bookings, active }) {
  const cancelled = bookings.length - active.length
  const revenue = active.reduce((total, booking) => total + booking.breakdown.total, 0)
  const guests = active.reduce((total, booking) => total + booking.pax, 0)
  const discounts = active.reduce((total, booking) => total + booking.breakdown.pwdDiscount + booking.breakdown.voucherDiscount, 0)
  const pwdCount = active.filter(booking => booking.pwd).length
  const metrics = [
    { icon: 'clipboard', label: 'Active bookings', value: active.length, detail: `${plural(bookings.length, 'booking')} in total` },
    { icon: 'banknote', label: 'Revenue', value: fmt(revenue).replace('.00', ''), detail: `${fmt(discounts).replace('.00', '')} in discounts given` },
    { icon: 'users', label: 'Guests aboard', value: guests, detail: plural(pwdCount, 'PWD booking') },
    { icon: 'x-circle', label: 'Cancellations', value: cancelled, detail: bookings.length ? `${Math.round(cancelled / bookings.length * 100)}% of all bookings` : 'No bookings yet' },
  ]
  return (
    <div className="kpi-grid" id="kpiGrid">
      {metrics.map((metric, index) => <div key={metric.label} className="kpi" style={{ '--i': index }}>
        <span className="kpi-ic"><Icon name={metric.icon} /></span>
        <div><small>{metric.label}</small><strong>{metric.value}</strong><span>{metric.detail}</span></div>
      </div>)}
    </div>
  )
}

function RevenueByRoute({ active }) {
  const routes = ROUTES.map(route => {
    const matching = active.filter(booking => booking.routeId === route.id)
    return { route, count: matching.length, total: matching.reduce((sum, booking) => sum + booking.breakdown.total, 0) }
  })
  const max = Math.max(1, ...routes.map(item => item.total))
  return (
    <div className="card">
      <h3><Icon name="chart" /> Revenue by route</h3>
      <div id="revenueChart">
        {routes.map(({ route, count, total }) => <div className="bar-row" key={route.id}>
          <span className="name" title={route.name}>{route.name}</span>
          <div className="bar" role="img" aria-label={`${route.name}: ${fmt(total)} from ${plural(count, 'booking')}`}>
            <span style={{ width: `${total / max * 100}%` }} />
          </div>
          <span className="val">{fmt(total).replace('.00', '')}</span>
        </div>)}
        {!active.length && <p className="muted small">No revenue yet.</p>}
      </div>
    </div>
  )
}

function Occupancy({ bookings, active }) {
  const [selected, setSelected] = useState('')
  const sailings = [...new Set(active.map(booking => `${booking.routeId}|${booking.date}`))]
    .sort((a, b) => a.split('|')[1].localeCompare(b.split('|')[1]))
  const sailing = sailings.includes(selected) ? selected : sailings[0] || ''
  const [routeId, date] = sailing.split('|')
  const cabins = sailing ? CABINS.map(cabin => {
    const used = cabin.capacity - remaining(bookings, routeId, date, cabin.id)
    return { ...cabin, used, percent: Math.round(used / cabin.capacity * 100) }
  }) : []
  const used = cabins.reduce((total, cabin) => total + cabin.used, 0)
  const capacity = cabins.reduce((total, cabin) => total + cabin.capacity, 0)
  return (
    <div className="card">
      <h3><Icon name="bed" /> Cabin occupancy</h3>
      <div className="field" style={{ marginBottom: '1rem' }}>
        <label htmlFor="occSailing">Sailing</label>
        <select id="occSailing" className="input" value={sailing} disabled={!sailing} onChange={e => setSelected(e.target.value)}>
          {!sailing && <option value="">No sailings booked yet</option>}
          {sailings.map(key => {
            const [id, day] = key.split('|')
            return <option key={key} value={key}>{getRoute(id)?.name || id} · {fmtDate(day)}</option>
          })}
        </select>
      </div>
      <div id="occupancy">
        {!sailing ? <Empty icon="bed"><p>No booked sailings.</p></Empty> : <>
          {cabins.map(cabin => <div className="occ-row" key={cabin.id}>
            <div className="occ-label"><strong>{cabin.name}</strong><span>{cabin.used} / {cabin.capacity} guests · {cabin.percent}%</span></div>
            <div className="bar" role="progressbar" aria-label={`${cabin.name} occupancy`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={cabin.percent}>
              <span className={cabin.percent >= 80 ? 'high' : cabin.percent >= 50 ? 'mid' : ''} style={{ width: `${cabin.percent}%` }} />
            </div>
          </div>)}
          <p className="muted small">Overall: {used} of {capacity} guest slots filled ({Math.round(used / capacity * 100)}%).</p>
        </>}
      </div>
    </div>
  )
}

function download(name, text) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' }))
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}

function ReservationTable({ bookings, onView, onCancel, onDelete, onEdit, onExport }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [route, setRoute] = useState('')
  const normalized = search.trim().toLowerCase()
  const tokens = normalized.split(/\s+/).filter(Boolean)
  const matches = bookings.filter(booking =>
    (!status || booking.status === status) && (!route || booking.routeId === route) &&
    [booking.ref, booking.guest.name, booking.guest.email].some(value => value.toLowerCase().includes(normalized))
  )
  return (
    <div className="card">
      <h3><Icon name="clipboard" /> Reservations</h3>
      <div className="admin-tools">
        <Search id="adminSearch" label="Search reservations" placeholder="Reference, guest, or email" value={search} onChange={setSearch} showClear={false} />
        <label htmlFor="adminStatus" className="sr-only">Filter by status</label>
        <select id="adminStatus" className="input" value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option><option>Confirmed</option><option>Cancelled</option></select>
        <label htmlFor="adminRoute" className="sr-only">Filter by route</label>
        <select id="adminRoute" className="input" value={route} onChange={e => setRoute(e.target.value)}>
          <option value="">All routes</option>
          {ROUTES.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button type="button" className="btn btn-ghost" disabled={!matches.length} onClick={() => {
          download(`andromeda-reservations-${today()}.csv`, toCsv(matches))
          onExport(matches.length)
        }}><Icon name="download" /> Export CSV</button>
      </div>
      <p className="search-meta" id="adminMeta" aria-live="polite">Showing {matches.length} of {plural(bookings.length, 'reservation')}</p>
      <div className="table-wrap">
        <table className="admin-table">
          <thead><tr><th>Reference</th><th>Guest</th><th>Voyage</th><th>Departure</th><th>Cabin</th><th>Guests</th><th>Total</th><th>Booked via</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody id="adminRows">
            {matches.map(booking => {
              const cancelled = booking.status === 'Cancelled'
              const admin = bookedBy(booking) === 'admin'
              const { ref, guest } = booking
              return <tr key={ref} className={cancelled ? 'is-cancelled' : ''}>
                <td className="ref"><Highlight text={ref} tokens={tokens} /></td>
                <td><Highlight text={guest.name} tokens={tokens} /><span className="sub"><Highlight text={guest.email} tokens={tokens} /></span></td>
                <td className="voyage">{booking.routeName}<span className="sub">{plural(booking.nights, 'night')}</span></td>
                <td className="nowrap">{toDate(booking.date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                <td>{booking.cabinName}</td><td>{booking.pax}</td>
                <td className="nowrap"><strong>{fmt(booking.breakdown.total)}</strong></td>
                <td className="nowrap"><span className="by"><Icon name={admin ? 'shield' : 'user'} /> {admin ? 'Front desk' : 'Online'}</span></td>
                <td><BookingStatus booking={booking} /></td>
                <td><div className="act">
                  <button type="button" data-admin="view" data-ref={ref} aria-label={`View ${ref}`} title="View receipt" onClick={() => onView(booking)}><Icon name="eye" /></button>
                  <button type="button" data-admin="edit" data-ref={ref} aria-label={`Edit ${ref}`} title="Edit booking" disabled={cancelled} onClick={() => onEdit(booking)}><Icon name="pencil" /></button>
                  <button type="button" data-admin="cancel" data-ref={ref} aria-label={`Cancel ${ref}`} title="Cancel booking" disabled={cancelled} onClick={() => onCancel(booking)}><Icon name="x-circle" /></button>
                  <button type="button" className="danger" data-admin="delete" data-ref={ref} aria-label={`Delete ${ref}`} title="Delete record" onClick={() => onDelete(booking)}><Icon name="trash" /></button>
                </div></td>
              </tr>
            })}
            {!matches.length && <tr><td colSpan={10}>
              <Empty icon="search" title={bookings.length ? 'No matching reservations' : 'No reservations yet'}>
                <p>{bookings.length ? 'Change the search or filters.' : 'New bookings appear here.'}</p>
              </Empty>
            </td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const TABS = [['overview', 'Overview'], ['reservations', 'Reservations'], ['sailings', 'Sailings'], ['reviews', 'Reviews'], ['settings', 'Settings'], ['activity', 'Activity']]

export function Admin({ visible, bookings, reviews, catalog, activity, actions }) {
  const [tab, setTab] = useState('overview')
  const [range, setRange] = useState({ preset: '30' })
  const resolved = resolveRange(range, bookings)
  const ranged = bookings.filter(booking => inRange(booking, resolved))
  const active = ranged.filter(booking => booking.status === 'Confirmed')
  const pending = reviews.filter(review => review.status === 'pending').length

  function keyDown(event) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const index = (TABS.findIndex(([id]) => id === tab) + step + TABS.length) % TABS.length
    setTab(TABS[index][0])
    document.getElementById(`admin-tab-${TABS[index][0]}`).focus()
  }

  return (
    <section id="view-admin" className={visible ? '' : 'hidden'} role="tabpanel" aria-labelledby="tab-admin">
      <div className="bookings-head">
        <div><h2>Dashboard</h2><p className="muted">Saved on this device.</p></div>
        <div className="head-actions">
          <button type="button" className="btn btn-ghost" id="clearAllBtn" disabled={!bookings.length} onClick={actions.onClear}><Icon name="trash" /> Clear bookings</button>
        </div>
      </div>
      <div className="admin-tabs" role="tablist" aria-label="Dashboard sections" onKeyDown={keyDown}>
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`admin-tab-${id}`} aria-selected={tab === id} aria-controls="admin-panel" tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>
            {label}{id === 'reviews' && pending > 0 && <span className="badge">{pending}</span>}
          </button>
        ))}
      </div>
      <div className="admin-panel" id="admin-panel" role="tabpanel" aria-labelledby={`admin-tab-${tab}`} key={tab}>
        {tab === 'overview' && <>
          <DateRange range={range} resolved={resolved} onChange={setRange} />
          <Metrics bookings={ranged} active={active} />
          <TrendChart buckets={trend(ranged, resolved)} />
          <div className="admin-grid">
            <RevenueByRoute active={active} />
            <Alerts bookings={bookings} catalog={catalog} />
          </div>
        </>}
        {tab === 'reservations' && <ReservationTable bookings={bookings} onView={actions.onView} onCancel={actions.onCancel} onDelete={actions.onDelete} onEdit={actions.onEdit} onExport={actions.onExport} />}
        {tab === 'sailings' && <>
          <Occupancy bookings={bookings} active={bookings.filter(booking => booking.status === 'Confirmed')} />
          <Manifest bookings={bookings} catalog={catalog} onPrint={actions.onPrint} />
        </>}
        {tab === 'reviews' && <ReviewModeration reviews={reviews} actions={actions} />}
        {tab === 'settings' && <Settings catalog={catalog} bookings={bookings} actions={actions} />}
        {tab === 'activity' && <ActivityLog activity={activity} />}
      </div>
    </section>
  )
}
