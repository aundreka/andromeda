import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { ACTIVITY_KEY, ACTIVITY_LIMIT, applyEdit, editError, readActivity, today } from './admin.js'
import { EditBookingForm } from './AdminTools.jsx'
import Booking, { BookingBanner } from './Booking.jsx'
import { allSailings, CATALOG_KEY, openSailings, readCatalog, sailingError, voucherError, voucherLabel, withSailing, withVoucher } from './catalog.js'
import Chat from './Chat.jsx'
import { bookedBy, calculate, createBookingRecord, fmt, fmtDate, freshState, getCabin, getRoute, isAuthorized, passengerNameError, plural, remaining, starterBookings, STORAGE_KEY } from './domain.js'
import { Footer, Home, YachtTour } from './Home.jsx'
import Receipt from './Receipt.jsx'
import { Admin, MyBookings } from './Reservations.jsx'
import { createReview, readReviews, REVIEWS_KEY } from './reviews.js'
import SignIn from './SignIn.jsx'
import { Dialog, Icon, ToastStack } from './ui.jsx'
import { useSiteEffects } from './useSiteEffects.js'

const SESSION_KEY = 'andromeda_session_v1'
const STARTER_KEY = 'andromeda_starter_v1'
const NAVIGATION = [
  ['destinations', 'Destinations'],
  ['onboard', 'Onboard'],
  ['yacht3d', '3D Tour'],
  ['reviews', 'Reviews'],
  ['booking', 'Reservations'],
]
const RECEIPT_STEPS = ['Checking details', 'Applying discounts', 'Reserving cabin', 'Preparing receipt']

function readSession() {
  try {
    const value = JSON.parse(localStorage.getItem(SESSION_KEY))
    return isAuthorized(value) ? value : null
  } catch {
    return null
  }
}

function readBookings(raw) {
  try {
    const value = JSON.parse(raw === undefined ? localStorage.getItem(STORAGE_KEY) : raw)
    // voyage names follow the current list, so bookings saved under an older name stay consistent
    return Array.isArray(value) ? value.map(booking => ({ ...booking, routeName: getRoute(booking.routeId)?.name || booking.routeName })) : []
  } catch {
    return []
  }
}

// A browser that has never opened the site starts with a set of reservations already on the books.
function initialBookings() {
  const saved = readBookings()
  try {
    if (localStorage.getItem(STARTER_KEY)) return saved
    const next = starterBookings(saved.filter(booking => !booking.guest?.email?.endsWith('@example.invalid')))
    localStorage.setItem(STARTER_KEY, '1')
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return next
  } catch {
    return saved
  }
}

function Header({ session, view, scrolled, activeSection, bookingCount, onNavigate, onSection, onSignIn, onSignOut }) {
  const header = useRef(null)
  const admin = session?.role === 'admin'
  const bookLabel = session ? 'Browse voyages' : 'Book a Cruise'
  useLayoutEffect(() => {
    const updateHeight = () => document.documentElement.style.setProperty('--header-height', `${header.current.offsetHeight}px`)
    updateHeight()
    const observer = new ResizeObserver(updateHeight)
    observer.observe(header.current)
    return () => observer.disconnect()
  }, [])
  return (
    <header ref={header} className={`site-header${scrolled ? ' scrolled' : ''}`}>
      <a className="brand" href="#home" onClick={onSection} aria-label="Andromeda Royalty Cruise, home">
        <span className="logo" aria-hidden="true"><Icon name="brand" className="brand" /></span>
        <div><h1>Andromeda <small>Royalty Cruise</small></h1></div>
      </a>
      <div className="header-right">
        {!session && <nav className="nav-links" aria-label="Page sections">
          {NAVIGATION.map(([id, label]) => <a key={id} href={`#${id}`} data-section={id} className={activeSection === id ? 'active' : ''} onClick={onSection}>{label}</a>)}
        </nav>}
        <nav className="tabs" role="tablist" aria-label="Main sections">
          <button type="button" className="tab" role="tab" id="tab-book" aria-label={bookLabel} aria-controls="view-book" aria-selected={view === 'book' || view === 'reserve'} onClick={() => onNavigate('book', 'booking')}>
            <Icon name="ship" /> <span>{bookLabel}</span>
          </button>
          {session && !admin && <button type="button" className="tab" role="tab" id="tab-bookings" aria-label={`My Bookings, ${bookingCount} confirmed`} aria-controls="view-bookings" aria-selected={view === 'bookings'} onClick={() => onNavigate('bookings')}>
            <Icon name="clipboard" /> <span>My Bookings</span> <span className="badge" id="bookingCount">{bookingCount}</span>
          </button>}
          {admin && <button type="button" className="tab" role="tab" id="tab-admin" aria-label="Dashboard" aria-controls="view-admin" aria-selected={view === 'admin'} onClick={() => onNavigate('admin')}>
            <Icon name="chart" /> <span>Dashboard</span>
          </button>}
          {session && <button type="button" className="tab" role="tab" id="tab-tour" aria-label="Yacht tour" aria-controls="view-tour" aria-selected={view === 'tour'} onClick={() => onNavigate('tour')}>
            <Icon name="box" /> <span>Yacht tour</span>
          </button>}
        </nav>
        {!session && <button type="button" className="btn btn-ghost btn-sm" onClick={onSignIn}>Sign in</button>}
        {session && <div className="user-chip" id="userChip">
          <span className="avatar" id="userAvatar"><Icon name={admin ? 'shield' : 'user'} /></span>
          <div className="user-meta"><strong id="userName">{session.name}</strong><small id="userRole">{admin ? 'Administrator' : 'Guest access'}</small></div>
          <button type="button" className="icon-btn" id="signOutBtn" aria-label="Sign out" title="Sign out" onClick={onSignOut}><Icon name="log-out" /></button>
        </div>}
      </div>
    </header>
  )
}

function ReceiptLoader({ step }) {
  return (
    <div className="loader" id="loader" role="status" aria-live="assertive">
      <div className="loader-card">
        <div className="compass"><div className="ring" /><div className="ring two" /><div className="core"><Icon name="ship" /></div></div>
        <p className="loader-text" id="loaderText">{step < RECEIPT_STEPS.length ? `${RECEIPT_STEPS[step]}…` : 'Receipt ready!'}</p>
        <div className="loader-bar"><span id="loaderFill" style={{ width: `${Math.min(step + 1, RECEIPT_STEPS.length) / RECEIPT_STEPS.length * 100}%` }} /></div>
      </div>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState(readSession)
  const [authTarget, setAuthTarget] = useState(null)
  const [bookings, setBookings] = useState(initialBookings)
  const latestBookings = useRef(bookings)
  const [reviews, setReviews] = useState(() => readReviews())
  const [catalog, setCatalog] = useState(() => readCatalog())
  const [activity, setActivity] = useState(() => readActivity())
  const latestActivity = useRef(activity)
  const [draft, setDraft] = useState(freshState)
  const [wizardKey, setWizardKey] = useState(0)
  const [receipt, setReceipt] = useState(null)
  const [printNode, setPrintNode] = useState(null)
  const [view, setView] = useState(() => session?.role === 'admin' ? 'admin' : 'book')
  const [scroll, setScroll] = useState(null)
  const [activeSection, setActiveSection] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [toasts, setToasts] = useState([])
  const toastId = useRef(0)
  const adminAttempts = useRef({ lockUntil: 0, failed: 0 })
  const timers = useRef([])
  const [loaderStep, setLoaderStep] = useState(null)
  const authorized = isAuthorized(session)
  const admin = session?.role === 'admin'
  const guestBookings = bookings.filter(booking => bookedBy(booking) === 'guest')
  const bookingCount = guestBookings.filter(booking => booking.status === 'Confirmed').length
  useSiteEffects(view, setActiveSection, setScrolled, authorized)

  useEffect(() => {
    document.body.classList.toggle('auth-open', !!authTarget)
    return () => document.body.classList.remove('auth-open')
  }, [authTarget])

  useLayoutEffect(() => {
    if (!scroll) return
    if (scroll.target) document.getElementById(scroll.target)?.scrollIntoView({ behavior: scroll.behavior, block: 'start' })
    else window.scrollTo({ top: 0, behavior: scroll.behavior })
  }, [scroll])

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    function syncBookings(event) {
      if (event.key === REVIEWS_KEY) setReviews(readReviews(event.newValue))
      if (event.key === CATALOG_KEY) setCatalog(readCatalog(event.newValue))
      if (event.key === ACTIVITY_KEY) {
        latestActivity.current = readActivity(event.newValue)
        setActivity(latestActivity.current)
      }
      if (event.key !== STORAGE_KEY) return
      const next = readBookings(event.newValue)
      latestBookings.current = next
      setBookings(next)
    }
    window.addEventListener('storage', syncBookings)
    return () => window.removeEventListener('storage', syncBookings)
  }, [])

  function notify(type, title, message = '', duration = 3200) {
    const item = { id: ++toastId.current, type, title, message, duration }
    setToasts(current => [...current.slice(-3), item])
  }

  const closeToast = useCallback(id => setToasts(current => current.filter(toast => toast.id !== id)), [])

  function saveBookings(next) {
    latestBookings.current = next
    setBookings(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      notify('warning', 'Couldn’t save to this browser', 'Changes will be lost when the page is refreshed.')
    }
  }

  function persist(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      notify('warning', 'Couldn’t save to this browser', 'Changes will be lost when the page is refreshed.')
    }
  }

  function log(action, detail) {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: new Date().toISOString(),
      actor: session ? `${session.name} (${admin ? 'Admin' : 'Guest'})` : 'Guest', action, detail,
    }
    latestActivity.current = [entry, ...latestActivity.current].slice(0, ACTIVITY_LIMIT)
    setActivity(latestActivity.current)
    persist(ACTIVITY_KEY, latestActivity.current)
  }

  function saveReviews(next) {
    setReviews(next)
    persist(REVIEWS_KEY, next)
  }

  function saveCatalog(next) {
    setCatalog(next)
    persist(CATALOG_KEY, next)
  }

  function postReview(booking, draftReview) {
    saveReviews([createReview(booking, draftReview), ...reviews.filter(review => review.ref !== booking.ref)])
    log('Review submitted', `${booking.ref} · ${draftReview.rating} stars`)
    notify('success', 'Review submitted', 'It will appear once the cruise line approves it.', 4500)
  }

  function approveReview(review) {
    saveReviews(reviews.map(item => item.id === review.id ? { ...item, status: 'approved' } : item))
    log('Review approved', `${review.ref} · ${review.name}`)
    notify('success', 'Review published')
  }

  function replyReview(review, text) {
    saveReviews(reviews.map(item => item.id === review.id ? { ...item, reply: text ? { text, at: new Date().toISOString() } : undefined } : item))
    log(text ? 'Review reply saved' : 'Review reply removed', `${review.ref} · ${review.name}`)
    notify('success', text ? 'Reply saved' : 'Reply removed')
  }

  function deleteReview(review) {
    setDialog({
      title: 'Remove this review?', icon: 'trash', variant: 'danger', confirmText: 'Remove review', cancelText: 'Keep it',
      content: <p>The review by <strong>{review.name}</strong> for booking <strong className="code">{review.ref}</strong> will be removed. This can’t be undone.</p>,
      onConfirm: () => {
        saveReviews(reviews.filter(item => item.id !== review.id))
        log('Review removed', `${review.ref} · ${review.name}`)
        notify('success', 'Review removed')
      },
    })
  }

  function addVoucher(code, type, amount) {
    const problem = voucherError(code, type, amount, catalog)
    if (problem) return problem
    const voucher = { type, value: type === 'percent' ? amount / 100 : amount, active: true }
    saveCatalog(withVoucher(catalog, code, voucher))
    log('Voucher added', `${code} · ${voucherLabel(voucher)}`)
    notify('success', 'Voucher added', `${code}: ${voucherLabel(voucher)}`)
    return ''
  }

  function toggleVoucher(code) {
    const voucher = { ...catalog.vouchers[code], active: !catalog.vouchers[code].active }
    saveCatalog(withVoucher(catalog, code, voucher))
    log(voucher.active ? 'Voucher enabled' : 'Voucher disabled', code)
    notify('info', voucher.active ? 'Voucher enabled' : 'Voucher disabled', code)
  }

  function addSailing(routeId, date) {
    const route = getRoute(routeId)
    const problem = sailingError(route, date, catalog, today())
    if (problem) return problem
    saveCatalog(withSailing(catalog, routeId, current => ({ ...current, added: [...current.added, date] })))
    log('Sailing date added', `${route.name} · ${fmtDate(date)}`)
    notify('success', 'Sailing date added', `${route.name}, ${fmtDate(date)}`)
    return ''
  }

  function toggleSailing(routeId, date) {
    const route = getRoute(routeId)
    const closing = openSailings(route, catalog).includes(date)
    saveCatalog(withSailing(catalog, routeId, current => ({
      ...current, closed: closing ? [...current.closed, date] : current.closed.filter(day => day !== date),
    })))
    log(closing ? 'Sailing closed' : 'Sailing reopened', `${route.name} · ${fmtDate(date)}`)
    notify('info', closing ? 'Sailing closed to new bookings' : 'Sailing reopened', `${route.name}, ${fmtDate(date)}`)
  }

  function editBooking(booking) {
    const form = { current: null }
    setDialog({
      title: `Edit ${booking.ref}`, icon: 'pencil', keepOpen: true, confirmText: 'Save changes', cancelText: 'Discard',
      content: <EditBookingForm booking={booking} bookings={latestBookings.current} catalog={catalog} onChange={value => { form.current = value }} />,
      onConfirm: () => {
        const { values } = form.current
        const dates = [...allSailings(getRoute(booking.routeId), catalog)]
        const problem = editError(booking, values, latestBookings.current, dates)
        if (problem) {
          notify('error', 'Can’t save these changes', problem)
          return
        }
        const next = applyEdit(booking, values, catalog.vouchers)
        const changes = [
          values.date !== booking.date && `date ${fmtDate(booking.date)} → ${fmtDate(values.date)}`,
          values.cabinId !== booking.cabinId && `cabin ${booking.cabinName} → ${next.cabinName}`,
          values.pax !== booking.pax && `guests ${booking.pax} → ${values.pax}`,
        ].filter(Boolean)
        setDialog(null)
        if (!changes.length) return
        saveBookings(latestBookings.current.map(item => item.ref === booking.ref ? next : item))
        log('Booking edited', `${booking.ref} · ${changes.join(', ')} · total ${fmt(booking.breakdown.total)} → ${fmt(next.breakdown.total)}`)
        notify('success', 'Booking updated', `${booking.ref} now totals ${fmt(next.breakdown.total)}.`)
      },
    })
  }

  function saveSession(next) {
    setSession(next)
    try {
      if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next))
      else localStorage.removeItem(SESSION_KEY)
    } catch {
      // The session still works until the page is reloaded.
    }
  }

  function navigate(next, target) {
    setView(next)
    const smooth = view === next && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setScroll({ target, behavior: smooth ? 'smooth' : 'instant' })
  }

  // Booking is open to everyone; a visitor who hasn't signed in books in the 'reserve' view.
  function requestAccess(next, target) {
    if (next === 'book' && target === 'booking') {
      if (draft.step === 4) resetWizard()
      else setDraft(current => ({ ...current, step: 1 }))
      navigate(authorized ? 'book' : 'reserve', 'booking')
      return
    }
    if (!authorized) {
      setAuthTarget({ view: next, target, trigger: document.activeElement })
      return
    }
    navigate(next, target)
  }

  function goToSection(event) {
    event.preventDefault()
    const target = event.currentTarget.hash.slice(1)
    if (authorized || target === 'booking') requestAccess('book', 'booking')
    else navigate('book', target)
  }

  function resetWizard() {
    setDraft(freshState())
    setReceipt(null)
    setWizardKey(current => current + 1)
  }

  function selectRoute(id, fromShowcase = false) {
    const startingOver = fromShowcase && draft.step === 4
    if (startingOver) resetWizard()
    setDraft(current => ({
      ...current,
      step: fromShowcase ? 1 : current.step,
      routeId: id,
      date: current.routeId === id ? current.date : '',
      cabinId: current.routeId === id ? current.cabinId : null,
    }))
    if (startingOver || draft.routeId !== id) {
      const route = getRoute(id)
      notify('info', 'Voyage selected', route.name)
    }
    if (fromShowcase) requestAccess('book', 'booking')
  }

  function signIn(next) {
    saveSession(next)
    setAuthTarget(null)
    navigate(authTarget?.view || (next.role === 'admin' ? 'admin' : 'book'), authTarget?.target)
    if (next.role === 'admin') {
      notify('success', 'Signed in as Admin')
    } else {
      if (!passengerNameError(next.name)) setDraft(current => ({ ...current, name: current.name || next.name }))
      notify('success', 'Signed in')
    }
  }

  function signOut() {
    setDialog({
      title: 'Sign out?', icon: 'log-out', confirmText: 'Sign out', cancelText: 'Stay signed in',
      content: <p>Unconfirmed booking details will be cleared. Saved bookings stay on this device.</p>,
      onConfirm: () => {
        saveSession(null)
        resetWizard()
        navigate('book')
        notify('info', 'Signed out')
      },
    })
  }

  function book(draftAtConfirmation) {
    const { routeId, date, cabinId, pax } = draftAtConfirmation
    function unavailable() {
      if (remaining(latestBookings.current, routeId, date, cabinId) >= pax) return false
      setDraft(current => ({ ...current, step: 1 }))
      notify('error', 'Cabin no longer available', 'Please choose another cabin or date.')
      return true
    }
    if (unavailable()) return
    setLoaderStep(0)
    for (let step = 1; step <= RECEIPT_STEPS.length; step++) {
      timers.current.push(setTimeout(() => setLoaderStep(step), step * 620))
    }
    timers.current.push(setTimeout(() => {
      timers.current.length = 0
      setLoaderStep(null)
      if (unavailable()) return
      const existing = latestBookings.current
      const booking = createBookingRecord(draftAtConfirmation, session?.role || 'guest', existing, catalog.vouchers)
      saveBookings([booking, ...existing])
      setReceipt(booking)
      setDraft(current => ({ ...current, step: 4 }))
      log('Booking created', `${booking.ref} · ${booking.routeName} · ${fmtDate(booking.date)}`)
      notify('success', 'Booking confirmed', `Reference ${booking.ref}`, 4500)
    }, RECEIPT_STEPS.length * 620 + 500))
  }

  function confirmBooking() {
    const route = getRoute(draft.routeId)
    const cabin = getCabin(draft.cabinId)
    setDialog({
      title: 'Confirm reservation?', icon: 'ship', confirmText: 'Confirm booking', cancelText: 'Review',
      content: <>
        <p>You’re booking <strong>{route.name}</strong> for <strong>{plural(draft.pax, 'guest')}</strong> in a <strong>{cabin.name}</strong> cabin, sailing on <strong>{fmtDate(draft.date)}</strong>.</p>
        <div className="modal-total"><span>Total amount</span><strong>{fmt(calculate(draft, catalog.vouchers).total)}</strong></div>
      </>,
      onConfirm: () => book(draft),
    })
  }

  function printSheet(node) {
    flushSync(() => setPrintNode(node))
    window.print()
  }

  const print = booking => printSheet(<Receipt booking={booking} />)

  function viewBooking(booking) {
    setDialog({
      title: `Receipt ${booking.ref}`, wide: true, keepOpen: true, confirmText: 'Print Receipt', cancelText: 'Close',
      content: <Receipt booking={booking} />, onConfirm: () => print(booking),
    })
  }

  function cancelBooking(booking) {
    setDialog({
      title: 'Cancel this booking?', icon: 'x-circle', variant: 'danger', confirmText: 'Yes, cancel booking', cancelText: 'Keep booking',
      content: <>
        <p>Booking <strong className="code">{booking.ref}</strong> for <strong>{booking.guest.name}</strong> ({booking.routeName}, {fmtDate(booking.date)}) will be cancelled.</p>
        <p>Its {plural(booking.pax, 'cabin slot')} will be released. This can’t be undone.</p>
      </>,
      onConfirm: () => {
        const cancelledAt = new Date().toISOString()
        saveBookings(latestBookings.current.map(item => item.ref === booking.ref && item.status === 'Confirmed' ?
          { ...item, status: 'Cancelled', cancelledAt } : item))
        log('Booking cancelled', `${booking.ref} · ${booking.guest.name}`)
        notify('warning', 'Booking cancelled', `${booking.ref} was cancelled and its cabin slots were released.`)
      },
    })
  }

  function deleteBooking(booking) {
    setDialog({
      title: 'Delete this record?', icon: 'trash', variant: 'danger', confirmText: 'Delete record', cancelText: 'Keep it',
      content: <>
        <p>Reservation <strong className="code">{booking.ref}</strong> for <strong>{booking.guest.name}</strong> will be permanently removed.</p>
        <p>{booking.status === 'Confirmed' && 'Its cabin slots will be released. '}This can’t be undone.</p>
      </>,
      onConfirm: () => {
        saveBookings(latestBookings.current.filter(item => item.ref !== booking.ref))
        log('Booking deleted', `${booking.ref} · ${booking.guest.name}`)
        notify('success', 'Record deleted', `${booking.ref} was removed.`)
      },
    })
  }

  function clearAll() {
    setDialog({
      title: 'Clear all bookings?', icon: 'trash', variant: 'danger', confirmText: 'Delete all', cancelText: 'Keep them',
      content: <><p>This permanently deletes <strong>{plural(bookings.length, 'booking')}</strong> saved on this device, including their receipts.</p><p>This can’t be undone.</p></>,
      onConfirm: () => {
        const count = latestBookings.current.length
        saveBookings([])
        log('All bookings cleared', plural(count, 'booking'))
        notify('success', 'All bookings cleared', `${plural(count, 'booking')} removed.`)
      },
    })
  }

  const reserving = !authorized && view === 'reserve'

  return (
    <>
      <div className={`${authorized || view !== 'book' ? 'in-app-view' : ''} ${admin ? 'is-admin' : ''}`} inert={!!authTarget || !!dialog || loaderStep !== null}>
        <Header session={session} view={view} scrolled={scrolled} activeSection={activeSection} bookingCount={bookingCount}
          onNavigate={requestAccess} onSection={goToSection} onSignIn={() => setAuthTarget({ trigger: document.activeElement })} onSignOut={signOut} />
        {!authorized && <Home visible={view === 'book'} goToSection={goToSection} onChooseRoute={id => selectRoute(id, true)} reviews={reviews} />}
        <main>
          <section id="view-book" className={view === 'book' || reserving ? '' : 'hidden'} role="tabpanel" aria-labelledby="tab-book">
            {authorized || reserving ? <div id="booking" className="booking-workspace"><Booking key={wizardKey} catalog={catalog} draft={draft} setDraft={setDraft} bookings={bookings} notify={notify}
              onSelectRoute={selectRoute} onConfirm={confirmBooking} receipt={receipt} onPrint={print}
              onOpenBookings={() => requestAccess(admin ? 'admin' : 'bookings')} admin={admin} signedIn={authorized} onReset={() => {
                resetWizard()
                navigate(authorized ? 'book' : 'reserve', 'progress')
                notify('info', 'New booking')
              }} /></div> : <>
                <BookingBanner />
                <div className="booking-access">
                  <button type="button" className="btn" onClick={() => requestAccess('book', 'booking')}>Start booking <Icon name="arrow-right" /></button>
                </div>
              </>}
          </section>
          {authorized && !admin && <MyBookings visible={view === 'bookings'} bookings={guestBookings} onStart={() => requestAccess('book', 'booking')} onView={viewBooking} reviews={reviews} onReview={postReview} />}
          {authorized && <section id="view-tour" className={view === 'tour' ? 'customer-tour' : 'hidden'} role="tabpanel" aria-labelledby="tab-tour">
            <YachtTour goToSection={goToSection} />
          </section>}
          {admin && <Admin visible={view === 'admin'} bookings={bookings} reviews={reviews} catalog={catalog} activity={activity} actions={{
            onClear: clearAll, onView: viewBooking, onCancel: cancelBooking, onDelete: deleteBooking, onEdit: editBooking,
            onExport: count => log('Reservations exported', `${plural(count, 'row')} to CSV`), onPrint: printSheet,
            onApproveReview: approveReview, onReplyReview: replyReview, onDeleteReview: deleteReview,
            onAddVoucher: addVoucher, onToggleVoucher: toggleVoucher, onAddSailing: addSailing, onToggleSailing: toggleSailing,
          }} />}
        </main>
        <Footer session={session} goToSection={goToSection} onChooseRoute={id => selectRoute(id, true)} onNavigate={requestAccess} />
      </div>
      {authTarget && <SignIn onSignIn={signIn} onCancel={() => setAuthTarget(null)} returnFocus={authTarget.trigger} adminAttempts={adminAttempts} />}
      {!authTarget && <Chat session={session} bookings={guestBookings} catalog={catalog} />}
      <ToastStack toasts={toasts} onClose={closeToast} />
      {dialog && <Dialog options={dialog} onClose={() => setDialog(null)} />}
      {loaderStep !== null && <ReceiptLoader step={loaderStep} />}
      {printNode && createPortal(printNode, document.getElementById('printRoot'))}
    </>
  )
}
