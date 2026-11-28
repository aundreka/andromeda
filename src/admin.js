import { ADDONS, addDays, calculate, CABINS, getCabin, getRoute, MAX_PAX, plural, remaining, ROUTES, SHIP_CAPACITY, toDate } from './domain.js'
import { allSailings, isClosed } from './catalog.js'

export const ACTIVITY_KEY = 'andromeda_activity_v1'
export const ACTIVITY_LIMIT = 300
export const NEARLY_FULL = 80
export const NEARLY_EMPTY = 20
export const EMPTY_WINDOW_DAYS = 30

const pad = number => String(number).padStart(2, '0')
export const dayKey = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
export const today = () => dayKey(new Date())
export const bookedDay = booking => dayKey(new Date(booking.createdAt))
const daysBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / 864e5)

export function readActivity(raw) {
  try {
    const value = JSON.parse(raw === undefined ? localStorage.getItem(ACTIVITY_KEY) : raw)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

/* ---------- editing a booking ---------- */
export function editError(booking, { date, cabinId, pax }, bookings, dates) {
  if (!dates.includes(date)) return 'Choose a listed sailing date.'
  if (!getCabin(cabinId)) return 'Choose a cabin.'
  if (!Number.isInteger(pax) || pax < 1 || pax > MAX_PAX) return `Guests must be between 1 and ${MAX_PAX}.`
  const others = bookings.filter(item => item.ref !== booking.ref)
  const left = remaining(others, booking.routeId, date, cabinId)
  if (pax > left) return left ? `Only ${plural(left, 'place')} left in ${getCabin(cabinId).name} on that date.` : `${getCabin(cabinId).name} is sold out on that date.`
  return ''
}

// Reprices with the booking's own add-ons, PWD discount and voucher.
export function applyEdit(booking, { date, cabinId, pax }, vouchers, pricing) {
  const addons = booking.addons.map(addon => ADDONS.find(item => item.name === addon.name)?.id).filter(Boolean)
  const breakdown = calculate({ routeId: booking.routeId, date, cabinId, pax, addons, pwd: booking.pwd, voucher: booking.voucher }, vouchers, pricing, new Date(booking.createdAt))
  const moved = date !== booking.date || cabinId !== booking.cabinId
  return {
    ...booking, date, returnDate: addDays(date, booking.nights), cabinId, cabinName: getCabin(cabinId).name, pax, breakdown, rooms: moved ? [] : booking.rooms,
    editedAt: new Date().toISOString(),
  }
}

/* ---------- CSV export ---------- */
function cell(value) {
  let text = String(value ?? '')
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}` // stop spreadsheets running guest-entered text as a formula
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsv(bookings) {
  const head = ['Reference', 'Status', 'Booked on', 'Booked via', 'Guest', 'Email', 'Mobile', 'Voyage', 'Departure', 'Return', 'Nights', 'Cabin', 'Guests', 'Add-ons', 'PWD', 'Voucher', 'Discounts', 'Total']
  const rows = bookings.map(booking => [
    booking.ref, booking.status, booking.createdAt, booking.createdBy === 'admin' ? 'Front desk' : 'Online',
    booking.guest.name, booking.guest.email, booking.guest.phone, booking.routeName, booking.date, booking.returnDate, booking.nights,
    booking.cabinName, booking.pax, booking.addons.map(addon => addon.name).join('; '), booking.pwd ? 'Yes' : 'No', booking.voucher || '',
    (booking.breakdown.pwdDiscount + booking.breakdown.voucherDiscount).toFixed(2), booking.breakdown.total.toFixed(2),
  ])
  return [head, ...rows].map(row => row.map(cell).join(',')).join('\r\n')
}

/* ---------- sailings ---------- */
export const onSailing = (bookings, routeId, date) =>
  bookings.filter(booking => booking.status === 'Confirmed' && booking.routeId === routeId && booking.date === date)

export function sailingLoads(bookings, catalog, from = today()) {
  return ROUTES.flatMap(route => allSailings(route, catalog).filter(date => date >= from).map(date => {
    const used = onSailing(bookings, route.id, date).reduce((total, booking) => total + booking.pax, 0)
    const percent = Math.round(used / SHIP_CAPACITY * 100)
    const daysOut = daysBetween(from, date)
    const closed = isClosed(route.id, date, catalog)
    const flag = percent >= NEARLY_FULL ? 'full' : !closed && percent < NEARLY_EMPTY && daysOut <= EMPTY_WINDOW_DAYS ? 'empty' : null
    return { route, date, used, percent, daysOut, closed, flag }
  })).sort((a, b) => a.date.localeCompare(b.date))
}

export function manifest(bookings, routeId, date) {
  const order = CABINS.map(cabin => cabin.id)
  return onSailing(bookings, routeId, date).sort((a, b) => order.indexOf(a.cabinId) - order.indexOf(b.cabinId) || a.guest.name.localeCompare(b.guest.name))
}

/* ---------- date range and trend ---------- */
export function resolveRange(range, bookings, now = today()) {
  if (range.preset === 'custom') return { from: range.from || '', to: range.to || now }
  if (range.preset === 'all') return { from: bookings.reduce((first, booking) => bookedDay(booking) < first ? bookedDay(booking) : first, now), to: now }
  return { from: addDays(now, 1 - Number(range.preset)), to: now }
}

export const inRange = (booking, { from, to }) => (!from || bookedDay(booking) >= from) && (!to || bookedDay(booking) <= to)

// Daily buckets, or weekly once the range is long enough that daily bars would be slivers.
export function trend(bookings, { from, to }) {
  if (!from || !to || from > to) return []
  const span = daysBetween(from, to) + 1
  const step = span > 45 ? 7 : 1
  const buckets = []
  for (let start = from; start <= to; start = addDays(start, step)) {
    const end = addDays(start, step - 1) > to ? to : addDays(start, step - 1)
    buckets.push({ start, end, revenue: 0, count: 0 })
  }
  bookings.filter(booking => booking.status === 'Confirmed').forEach(booking => {
    const bucket = buckets[Math.floor(daysBetween(from, bookedDay(booking)) / step)]
    if (!bucket) return
    bucket.revenue += booking.breakdown.total
    bucket.count++
  })
  return buckets
}

export const routeName = id => getRoute(id)?.name || id
