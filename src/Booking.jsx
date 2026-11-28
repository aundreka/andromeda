import { Fragment, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { activeVouchers, openSailings, voucherLabel } from './catalog.js'
import { ADDONS, CABINS, MAX_PAX, PHOTOS, ROUTES, STEP_NAMES, addDays, calculate, fmt, fmtDate, getAddon, getCabin, getRoute, plural, remaining, toDate, validateBooking } from './domain.js'
import { BoardingPass, CabinPreview, CompareCabins, DeckPlan, Itinerary } from './Extras.jsx'
import { Breakdown, Empty, FieldError, Highlight, Icon, Photo, Search } from './ui.jsx'
import Receipt from './Receipt.jsx'

export function BookingBanner() {
  return (
    <div className="booking-band reveal zoom" id="booking">
      <Photo id="bandImg" file={PHOTOS.fleet} width={1600} />
      <div>
        <h2>Reserve your voyage</h2>
      </div>
    </div>
  )
}

function Progress({ step, onStep }) {
  return (
    <div className="progress" id="progress" role="group" aria-label="Booking steps">
      <div className="progress-track" role="progressbar" aria-label="Booking progress" aria-valuemin={1} aria-valuemax={4}
        aria-valuenow={step} aria-valuetext={`Step ${step} of 4: ${STEP_NAMES[step - 1]}`}>
        <div className="progress-fill" id="progressFill" style={{ width: `${(step - 1) / 3 * 100}%` }} />
      </div>
      <ol className="steps" id="stepList">
        {STEP_NAMES.map((label, index) => {
          const number = index + 1
          return <li key={label} className={number < step ? 'done' : number === step ? 'active' : ''}>
            <button type="button" className="step-dot" data-step={number} aria-label={`Step ${number}: ${label}`}
              aria-current={number === step ? 'step' : undefined} disabled={number >= step || step === 4} onClick={() => onStep(number)}>
              <span className="num">{number}</span><span className="check"><Icon name="check" /></span>
            </button>
            <span className="step-label">{label}</span>
          </li>
        })}
      </ol>
    </div>
  )
}

const price = amount => fmt(amount).replace('.00', '')
const dayPart = (day, options) => toDate(day).toLocaleDateString('en-PH', options)

function RouteCards({ query, selected, sailings, onSelect, onItinerary, onClear, error }) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean)
  const routes = ROUTES.filter(route => {
    const text = [route.name, route.region, ...route.ports, `${route.nights} nights`, `${route.nights}-night`].join(' ').toLowerCase()
    return tokens.every(token => text.includes(token))
  })
  return (
    <>
      <p className="search-meta" id="searchMeta" aria-live="polite">
        {query ? `${routes.length} of ${ROUTES.length} cruises match “${query}”` : `${ROUTES.length} cruises available`}
      </p>
      <div className="route-grid" id="routeGrid" role="group" aria-label="Voyages" tabIndex={-1}
        aria-invalid={error ? true : undefined} aria-describedby="routeGrid-error">
        {routes.map(route => {
          const dates = sailings(route)
          return (
            <div key={route.id} className="route-item">
            <button type="button" className={`route-card${selected === route.id ? ' selected' : ''}`}
              data-route={route.id} aria-pressed={selected === route.id} onClick={() => onSelect(route.id)}>
              <div className="route-art" style={{ '--c1': route.colors[0], '--c2': route.colors[1] }}>
                <Photo file={route.photo} width={640} alt="" />
                <span className="nights"><Icon name="moon" /> {plural(route.nights, 'night')}</span>
              </div>
              <div className="route-info">
                <span className="region"><Highlight text={route.region} tokens={tokens} /></span>
                <h4><Highlight text={route.name} tokens={tokens} /></h4>
                <ol className="itinerary" aria-label="Ports of call">
                  {route.ports.map((port, i) => <li key={i}><Highlight text={port} tokens={tokens} /></li>)}
                </ol>
                <p className="desc">{route.desc}</p>
                <p className="route-meta"><Icon name="calendar" /> {dates.length ? `${plural(dates.length, 'sailing')}, next ${dayPart(dates[0], { month: 'short', day: 'numeric' })}` : 'No sailings open'}</p>
              </div>
              <div className="route-price">
                <small>From</small><strong>{price(CABINS[0].rate * route.nights)}</strong><small>per guest</small>
                <span className="btn btn-sm">{selected === route.id ? <><Icon name="check" /> Selected</> : 'Select'}</span>
              </div>
            </button>
            <button type="button" className="route-days" onClick={() => onItinerary(route)}><Icon name="map-pin" /> Day by day</button>
            </div>
          )
        })}
      </div>
      <FieldError id="routeGrid" error={error} />
      {!routes.length && <Empty icon="search" title="No cruises found">
        <button type="button" className="btn btn-ghost btn-sm" id="noResultsClear" onClick={onClear}>Clear search</button>
      </Empty>}
    </>
  )
}

function SailingDates({ route, dates, selected, bookings, onChange, error }) {
  return (
    <fieldset className="sailing-picker">
      <legend className="sr-only">Sailing date</legend>
      <div className="sailing-grid" id="departDate" role="group" aria-label="Sailing dates" tabIndex={-1}
        aria-invalid={error ? true : undefined} aria-describedby="departDate-error">
        {!dates.length && <p className="muted small">No sailings are open for this voyage right now.</p>}
        {dates.map(day => {
          const left = CABINS.reduce((total, cabin) => total + remaining(bookings, route.id, day, cabin.id), 0)
          return (
            <label key={day} className="sailing-option">
              <input type="radio" name="sailing-date" value={day} required checked={selected === day} onChange={() => onChange(day)} onClick={() => { if (selected === day) onChange(day) }} />
              <span className="sail-date" aria-hidden="true">
                <small>{dayPart(day, { month: 'short' })}</small><strong>{dayPart(day, { day: '2-digit' })}</strong><small>{dayPart(day, { weekday: 'short' })}</small>
              </span>
              <span className="sail-info">
                <strong>{fmtDate(day)}</strong>
                <small>Returns {fmtDate(addDays(day, route.nights))}</small>
                <small className={`avail ${left === 0 ? 'out' : left <= 12 ? 'low' : ''}`}>{left === 0 ? 'Sold out' : `${plural(left, 'place')} left`}</small>
              </span>
            </label>
          )
        })}
      </div>
      <FieldError id="departDate" error={error} />
    </fieldset>
  )
}

// One part of step 1. Finished parts fold down to a single row so the next choice is already in view.
function Pick({ id, number, title, state, summary, onChange, children }) {
  return (
    <section className={`pick ${state}`} id={`pick-${id}`}>
      <h3 className="pick-title"><span className="pick-num">{state === 'done' ? <Icon name="check" /> : number}</span> {title}</h3>
      {state === 'open' && <div className="pick-body">{children}</div>}
      {state === 'done' && <div className="chosen">
        {summary.photo && <span className="chosen-ph"><Photo file={summary.photo} width={240} alt="" /></span>}
        <div className="chosen-text"><strong>{summary.title}</strong><span>{summary.detail}</span></div>
        {summary.action}
        <button type="button" className="btn btn-ghost btn-sm" onClick={onChange} aria-label={`Change ${title.toLowerCase()}`}>Change</button>
      </div>}
    </section>
  )
}

function CabinCards({ route, date, selected, bookings, onSelect, error }) {
  return (
    <div className="cabin-grid" id="cabinGrid" role="group" aria-label="Cabins" tabIndex={-1}
      aria-invalid={error ? true : undefined} aria-describedby="cabinGrid-error">
      {CABINS.map(cabin => {
        const isSelected = cabin.id === selected
        const left = remaining(bookings, route.id, date, cabin.id)
        const availability = left === 0 ? 'Sold out' : `${left} of ${cabin.capacity} guest slots left`
        const availabilityClass = left === 0 ? 'out' : left <= 3 ? 'low' : ''
        return (
          <button key={cabin.id} type="button" className={`cabin-card${isSelected ? ' selected' : ''}`}
            data-cabin={cabin.id} aria-pressed={isSelected} disabled={left === 0} onClick={() => onSelect(cabin.id)}>
            <div className="cabin-ph">
              <Photo file={cabin.photo} width={600} alt={`${cabin.name} cabin`} />
              <span className="tier"><Icon name={isSelected ? 'check' : 'bed'} /> {isSelected ? 'Selected' : cabin.name}</span>
            </div>
            <div className="cabin-body">
              <h4>{cabin.name}</h4>
              <p className="desc">{cabin.desc}</p>
              <p className="rate">{price(cabin.rate)}<span>per guest, per night</span></p>
              {route && <p className="trip">{price(cabin.rate * route.nights)} per guest for {plural(route.nights, 'night')}</p>}
              <p className={`avail ${availabilityClass}`}>{availability}</p>
            </div>
          </button>
        )
      })}
    </div>
  )
}

function FullSummary({ route, cabin, draft, fare }) {
  return (
    <aside aria-label="Booking summary">
      <div className="card" id="summaryCard">
        <h3><Icon name="ship" /> Your voyage</h3>
        <div id="summaryBody" aria-live="polite">
          {!route ? <p className="muted small">Select a voyage.</p> : <>
            <div className="sum-trip">
              <h4>{route.name}</h4>
              <p>{route.ports.join(' → ')}</p>
              <dl>
                <dt>Departure</dt><dd>{draft.date ? fmtDate(draft.date) : 'Not chosen'}</dd>
                <dt>Duration</dt><dd>{plural(route.nights, 'night')}</dd>
                <dt>Cabin</dt><dd>{cabin?.name || 'Not chosen'}</dd>
                <dt>Guests</dt><dd>{draft.pax || 1}</dd>
              </dl>
            </div>
            {draft.date && cabin ? <Breakdown fare={fare} /> : <p className="muted small">Select a sailing and cabin to see the total.</p>}
          </>}
        </div>
      </div>
    </aside>
  )
}


export default function Booking({ catalog, draft, setDraft, bookings, notify, onSelectRoute, onConfirm, receipt, onPrint, onOpenBookings, onReset, admin, signedIn, onPrintPass, onShow }) {
  const [query, setQuery] = useState('')
  const [errors, setErrors] = useState({})
  const [voucherInput, setVoucherInput] = useState('')
  const [editing, setEditing] = useState(null)
  const heading = useRef(null)
  const previousStep = useRef(draft.step)
  const { step, routeId, cabinId, date, pax, addons, pwd, voucher } = draft
  const route = getRoute(routeId)
  const cabin = getCabin(cabinId)
  const fare = calculate(draft, catalog.vouchers, catalog.pricing)
  const dates = route ? openSailings(route, catalog) : []
  // Step 1 shows one choice at a time: the first unanswered one, or the one the guest reopened.
  const PICKS = ['voyage', 'date', 'cabin']
  const openPick = editing || (!route ? 'voyage' : !date ? 'date' : 'cabin')
  const previousPick = useRef(openPick)
  const pickState = (id, answered) => openPick === id ? 'open' : answered ? 'done' : 'waiting'

  useEffect(() => {
    if (previousPick.current === openPick) return
    previousPick.current = openPick
    if (step !== 1) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const above = PICKS[Math.max(0, PICKS.indexOf(openPick) - 1)]
    document.getElementById(`pick-${above}`)?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' })
  })

  useEffect(() => {
    if (previousStep.current === step) return
    previousStep.current = step
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.getElementById('progress').scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' })
    const timer = setTimeout(() => heading.current?.focus({ preventScroll: true }), 300)
    return () => clearTimeout(timer)
  }, [step])

  function update(patch) {
    setDraft(current => ({ ...current, ...patch }))
  }

  function setError(id, error) {
    setErrors(current => ({ ...current, [id]: error }))
  }

  function fieldProps(id, key, transform = value => value, hint) {
    return {
      id,
      className: `input${errors[id] ? ' invalid' : ''}`,
      value: draft[key],
      'aria-invalid': errors[id] ? true : undefined,
      'aria-describedby': hint ? `${hint} ${id}-error` : `${id}-error`,
      onChange: e => {
        update({ [key]: transform(e.target.value) })
        setError(id, '')
      },
    }
  }

  function next() {
    const nextErrors = validateBooking(draft, bookings, dates)
    const items = Object.entries(nextErrors)
    if (items.length) {
      flushSync(() => {
        setEditing(null)
        setErrors(nextErrors)
      })
      const [id, message] = items[0]
      const element = document.getElementById(id)
      if (!element) return
      const control = element.querySelector('input:not(:disabled), button:not(:disabled)') || element
      control.focus({ preventScroll: true })
      element.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' })
      notify('error', 'Check your booking', message)
    } else if (step < 3) {
      setErrors({})
      update({ step: step + 1 })
    } else {
      onConfirm()
    }
  }

  function changeDate(nextDate) {
    setError('departDate', '')
    setError('cabinGrid', '')
    if (cabin && nextDate && !remaining(bookings, routeId, nextDate, cabinId)) {
      update({ date: nextDate, cabinId: null, room: null })
      notify('warning', 'Cabin sold out', `${cabin.name} is full on this date. Please pick another cabin.`)
    } else {
      update({ date: nextDate, room: null })
    }
    setEditing(null)
  }

  function selectCabin(id) {
    if (!date) {
      setError('departDate', 'Please choose a sailing date first.')
      document.getElementById('departDate').focus()
      notify('warning', 'Pick a date first', 'Choose a sailing date to check cabin availability.')
      return
    }
    update({ cabinId: id, room: null })
  }

  function updatePax(value) {
    const count = value === '' ? '' : Number(value)
    update({ pax: count })
    const left = remaining(bookings, routeId, date, cabinId)
    let error = ''
    if (count > MAX_PAX) error = `Maximum of ${MAX_PAX} guests per booking.`
    else if (count > left) error = `Only ${plural(left, 'slot')} left in this cabin class.`
    setError('pax', error)
  }

  function incrementPax(delta) {
    const nextCount = Math.min(MAX_PAX, Math.max(1, (pax || 1) + delta))
    if (nextCount === pax) {
      notify('info', nextCount === MAX_PAX ? 'Guest limit reached' : 'At least 1 guest')
      return
    }
    updatePax(nextCount)
  }

  function togglePwd(checked) {
    update({ pwd: checked, pwdId: checked ? draft.pwdId : '' })
    setError('pwdId', '')
    if (checked) {
      requestAnimationFrame(() => document.getElementById('pwdId')?.focus())
      notify('success', 'PWD discount applied', '20% off your subtotal. Please enter the PWD ID number.')
    } else {
      notify('info', 'PWD discount removed', 'Your total has been updated.')
    }
  }

  function applyVoucher() {
    const code = voucherInput.trim().toUpperCase()
    if (!code || !Object.hasOwn(activeVouchers(catalog), code)) {
      setError('voucherInput', code ? 'This code is invalid or expired.' : 'Type a voucher code first.')
      document.getElementById('voucherInput').select()
      notify(code ? 'error' : 'warning', code ? 'Invalid voucher' : 'No code entered',
        code ? `“${code}” isn’t a valid voucher code.` : 'Type a voucher code before applying.')
      return
    }
    update({ voucher: code })
    setVoucherInput('')
    setError('voucherInput', '')
    const saved = calculate({ ...draft, voucher: code }, catalog.vouchers, catalog.pricing).voucherDiscount
    notify('success', 'Voucher applied', `${code}: ${voucherLabel(catalog.vouchers[code])}. You save ${fmt(saved)}.`)
  }

  function showItinerary(item) {
    onShow(`${item.name}, day by day`, <Itinerary route={item} date={item.id === routeId ? date : ''} />)
  }

  function clearRouteSearch() {
    setQuery('')
    document.getElementById('routeSearch').focus()
  }

  const review = step === 3 && route && cabin ? [
    ['Cruise', route.name], ['Departure', fmtDate(date)], ['Return', fmtDate(addDays(date, route.nights))],
    ['Cabin', cabin.name], ['Cabin number', draft.room || 'Best available'], ['Guests', pax], ['Add-ons', addons.map(id => getAddon(id).name).join(', ') || 'None'],
    ['Lead guest', draft.name], ['Email', draft.email], ['Mobile', draft.phone],
  ] : []

  return (
    <>
      <Progress step={step} onStep={number => update({ step: number })} />
      <div className={`layout${step >= 3 ? ' no-aside' : ''}`} id="layout">
        <div>
          {step === 1 && <div className="panel" id="step-1">
            <h2 tabIndex={-1} ref={heading}>Plan your voyage</h2>
            <Pick id="voyage" number={1} title="Voyage" state={pickState('voyage', !!route)} onChange={() => setEditing('voyage')}
              summary={route && { photo: route.photo, title: route.name, detail: `${plural(route.nights, 'night')} · ${route.ports.join(' → ')}`,
                action: <button type="button" className="btn btn-ghost btn-sm" onClick={() => showItinerary(route)}>Itinerary</button> }}>
              <Search id="routeSearch" label="Search cruises" placeholder="Destination, port, or nights" value={query} onChange={setQuery} />
              <RouteCards query={query.trim()} selected={routeId} sailings={item => openSailings(item, catalog)} onItinerary={showItinerary} error={errors.routeGrid} onClear={clearRouteSearch} onSelect={id => {
                onSelectRoute(id)
                setEditing(null)
                setErrors({})
              }} />
            </Pick>
            <Pick id="date" number={2} title="Sailing date" state={route ? pickState('date', !!date) : 'waiting'} onChange={() => setEditing('date')}
              summary={route && date && { title: fmtDate(date), detail: `Returns ${fmtDate(addDays(date, route.nights))}` }}>
              {route && <SailingDates route={route} dates={dates} selected={date} bookings={bookings} onChange={changeDate} error={errors.departDate} />}
            </Pick>
            <Pick id="cabin" number={3} title="Cabin" state={route && date ? pickState('cabin', !!cabin) : 'waiting'} onChange={() => setEditing('cabin')}
              summary={route && cabin && { photo: cabin.photo, title: cabin.name, detail: `${price(cabin.rate * route.nights)} per guest for ${plural(route.nights, 'night')}` }}>
              {route && date && <>
                <div className="pick-tools">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => onShow('Compare cabins', <CompareCabins route={route} />)}><Icon name="filter" /> Compare cabins</button>
                </div>
                <CabinCards route={route} date={date} selected={cabinId} bookings={bookings} error={errors.cabinGrid} onSelect={id => {
                  selectCabin(id)
                  setError('cabinGrid', '')
                }} />
                <FieldError id="cabinGrid" error={errors.cabinGrid} />
                {cabin && <div className="deck-pick">
                  <div className="deck-pick-head">
                    <div><h4>Choose your cabin on the deck plan</h4>
                      <p>{draft.room ? `Cabin ${draft.room} selected.` : 'Optional. Skip it and we’ll give you the best available.'}{pax > 2 ? ' Larger groups get neighbouring cabins.' : ''}</p></div>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => onShow(`${cabin.name} cabin in 3D`, <CabinPreview cabinId={cabin.id} />)}><Icon name="box" /> See it in 3D</button>
                  </div>
                  <DeckPlan bookings={bookings} routeId={routeId} date={date} cabinId={cabinId} selected={draft.room} onSelect={room => update({ room })} />
                </div>}
              </>}
            </Pick>
          </div>}

          {step === 2 && <div className="panel" id="step-2">
            <h2 tabIndex={-1} ref={heading}>Passenger details</h2>
            <div className="card">
              <h3><Icon name="user" /> Lead guest</h3>
              <div className="form-grid">
                <div className="field full">
                  <label htmlFor="guestName">Full name <span className="req">*</span></label>
                  <input {...fieldProps('guestName', 'name')} type="text" autoComplete="name" placeholder="Juan Dela Cruz" />
                  <FieldError id="guestName" error={errors.guestName} />
                </div>
                <div className="field">
                  <label htmlFor="guestEmail">Email address <span className="req">*</span></label>
                  <input {...fieldProps('guestEmail', 'email', value => value.replace(/\s/g, ''))} type="email" autoComplete="email" placeholder="juan@email.com" />
                  <FieldError id="guestEmail" error={errors.guestEmail} />
                </div>
                <div className="field">
                  <label htmlFor="guestPhone">Mobile number <span className="req">*</span></label>
                  <input {...fieldProps('guestPhone', 'phone', value => value.replace(/\D/g, '').slice(0, 11), 'guestPhone-hint')}
                    type="tel" inputMode="numeric" maxLength={11} autoComplete="tel" placeholder="09XXXXXXXXX" />
                  <span className="hint" id="guestPhone-hint">11 digits, starting with 09</span>
                  <FieldError id="guestPhone" error={errors.guestPhone} />
                </div>
                <div className="field">
                  <label htmlFor="pax">Number of guests <span className="req">*</span></label>
                  <div className="stepper">
                    <button type="button" aria-label="Decrease guests" onClick={() => incrementPax(-1)}><Icon name="minus" /></button>
                    <input {...fieldProps('pax', 'pax', undefined, 'pax-hint')} type="number" min={1} max={MAX_PAX} inputMode="numeric" onChange={e => updatePax(e.target.value)} />
                    <button type="button" aria-label="Increase guests" onClick={() => incrementPax(1)}><Icon name="plus" /></button>
                  </div>
                  <span className="hint" id="pax-hint">1 to {MAX_PAX} guests per booking</span>
                  <FieldError id="pax" error={errors.pax} />
                </div>
              </div>
            </div>
            <div className="card">
              <h3><Icon name="sparkles" /> Add-ons <span className="muted small" style={{ fontFamily: 'var(--sans)' }}>(optional)</span></h3>
              <div className="addon-grid" id="addonGrid">
                {ADDONS.map(addon => <label className="addon" key={addon.id}>
                  <input type="checkbox" id={`addon-${addon.id}`} checked={addons.includes(addon.id)}
                    onChange={e => update({ addons: e.target.checked ? [...addons, addon.id] : addons.filter(id => id !== addon.id) })} />
                  <span className="addon-ic"><Icon name={addon.icon} /></span>
                  <div><strong>{addon.name}</strong><span>{addon.desc}</span><br /><em>+{fmt(addon.price)} per guest</em></div>
                </label>)}
              </div>
            </div>
          </div>}

          {step === 3 && <div className="panel" id="step-3">
            <h2 tabIndex={-1} ref={heading}>Discounts &amp; review</h2>
            <div className="review-grid">
              <div>
                <div className="card">
                  <h3><Icon name="accessibility" /> PWD discount</h3>
                  <label className="check-row" htmlFor="pwdToggle">
                    <input type="checkbox" id="pwdToggle" checked={pwd} onChange={e => togglePwd(e.target.checked)} />
                    <span>Apply 20% discount</span>
                  </label>
                  {pwd && <div className="field" id="pwdIdWrap" style={{ marginTop: '1rem' }}>
                    <label htmlFor="pwdId">PWD ID number <span className="req">*</span></label>
                    <input {...fieldProps('pwdId', 'pwdId', value => value.toUpperCase(), 'pwdId-hint')}
                      type="text" maxLength={20} placeholder="e.g. 13-7601-000-1234567" />
                    <span className="hint" id="pwdId-hint">Present the physical ID at check-in.</span>
                    <FieldError id="pwdId" error={errors.pwdId} />
                  </div>}
                </div>
                <div className="card">
                  <h3><Icon name="ticket" /> Voucher code</h3>
                  <div className="voucher-row">
                    <label htmlFor="voucherInput" className="sr-only">Voucher code</label>
                    <input id="voucherInput" className={`input${errors.voucherInput ? ' invalid' : ''}`} type="text" placeholder="Enter code"
                      autoComplete="off" value={voucherInput} disabled={!!voucher} aria-invalid={errors.voucherInput ? true : undefined}
                      aria-describedby="voucherInput-error" onChange={e => { setVoucherInput(e.target.value); setError('voucherInput', '') }}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); applyVoucher() } }} />
                    <button type="button" className="btn btn-ghost" id="applyVoucher" disabled={!!voucher} onClick={applyVoucher}>Apply</button>
                  </div>
                  <FieldError id="voucherInput" error={errors.voucherInput} />
                  <div id="voucherApplied">{voucher && <span className="chip">
                    <Icon name="check" /> <span className="code">{voucher}</span> · {voucherLabel(catalog.vouchers[voucher])}
                    <button type="button" id="removeVoucher" aria-label={`Remove voucher ${voucher}`} onClick={() => {
                      update({ voucher: null })
                      notify('info', 'Voucher removed', `${voucher} is no longer applied.`)
                      requestAnimationFrame(() => document.getElementById('voucherInput')?.focus())
                    }}>Remove</button>
                  </span>}</div>
                  <p className="hint">One voucher per booking. Applied after the PWD discount.</p>
                </div>
                <div className="card">
                  <h3><Icon name="clipboard" /> Trip &amp; guest</h3>
                  <div className="review-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => update({ step: 1 })}>Edit voyage</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => update({ step: 2 })}>Edit guest</button>
                  </div>
                  <dl className="details" id="reviewDetails">{review.map(([label, value]) => <Fragment key={label}><dt>{label}</dt><dd>{value}</dd></Fragment>)}</dl>
                </div>
              </div>
              <div><div className="card" id="reviewCostCard">
                <h3><Icon name="receipt" /> Cost breakdown</h3>
                <div id="reviewBreakdown"><Breakdown fare={fare} /></div>
              </div></div>
            </div>
          </div>}

          {step === 4 && receipt && <div className="panel" id="step-4">
            <div className="receipt-wrap">
              <div className="success-banner">
                <div className="tick"><Icon name="check" /></div>
                <h2 tabIndex={-1} ref={heading}>You're booked!</h2>
              </div>
              <div id="receiptSlot"><Receipt booking={receipt} animate /></div>
              <BoardingPass booking={receipt} rooms={receipt.rooms || []} />
              <div className="receipt-actions">
                <button type="button" className="btn" onClick={() => onPrintPass(receipt)}><Icon name="download" /> Boarding pass (PDF)</button>
                <button type="button" className="btn btn-ghost" id="printReceiptBtn" onClick={() => onPrint(receipt)}><Icon name="printer" /> Print Receipt</button>
                <button type="button" className="btn btn-ghost" id="goBookingsBtn" onClick={onOpenBookings}>
                  <Icon name="clipboard" /> <span>{admin ? 'Open Dashboard' : signedIn ? 'View My Bookings' : 'Sign in to view bookings'}</span>
                </button>
                <button type="button" className="btn btn-ghost" id="bookAnotherBtn" onClick={onReset}><Icon name="plus" /> Book Another Cruise</button>
              </div>
            </div>
          </div>}

          {step < 4 && <div className="nav-buttons" id="navButtons">
            {route && <p className="voyage-strip"><Icon name="ship" /> {route.name}{date && ` · ${dayPart(date, { month: 'short', day: 'numeric' })}`}{cabin && ` · ${cabin.name}`}</p>}
            {step > 1 && <button type="button" className="btn btn-ghost" id="backBtn" onClick={() => update({ step: step - 1 })}><Icon name="arrow-left" /> Back</button>}
            {route && date && cabin ? <div className="booking-total" role="status">
              <span>Total · {plural(pax || 0, 'guest')}</span><strong>{fmt(fare.total)}</strong>
            </div> : <span className="spacer" />}
            <button type="button" className="btn" id="nextBtn" onClick={next}>
              {step === 3 ? <><Icon name="check" /> Confirm booking</> : <>{step === 1 ? 'Guest details' : 'Review booking'} <Icon name="arrow-right" /></>}
            </button>
          </div>}
        </div>
        {step < 3 && <FullSummary route={route} cabin={cabin} draft={draft} fare={fare} />}
      </div>
    </>
  )
}
