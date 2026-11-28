import { CABINS, toDate } from './domain.js'

/* ---------- cabin details, for the comparison table ---------- */
export const CABIN_DETAILS = {
  interior: { size: 14, bed: 'Queen bed', view: 'No window', perks: ['Ambient lighting', 'Rain shower', 'Smart TV'] },
  ocean: { size: 17, bed: 'Queen bed', view: 'Picture window', perks: ['Sea-view sofa', 'Rain shower', 'Smart TV'] },
  balcony: { size: 22, bed: 'King bed', view: 'Private balcony', perks: ['Balcony seating', 'Minibar', 'Priority boarding'] },
  suite: { size: 42, bed: 'King bed and lounge', view: 'Wraparound balcony', perks: ['Butler service', 'Sun loungers', 'Champagne on arrival', 'Priority boarding'] },
}

/* ---------- day-by-day itineraries ---------- */
export const ITINERARY = {
  'MNL-CRN': [
    { port: 'Manila', time: 'Board from 2:00 pm', note: 'Sail-away at 5:00 pm, then the welcome dinner.' },
    { port: 'Coron', time: 'Arrive 9:00 am', note: 'Kayangan Lake and the Twin Lagoon by tender.' },
    { port: 'Coron', time: 'Full day', note: 'Snorkel the Skeleton Wreck, then Maquinit hot spring at dusk.' },
    { port: 'Coron', time: 'Disembark 9:00 am', note: 'Breakfast onboard before transfers to Busuanga airport.' },
  ],
  'MNL-ENI': [
    { port: 'Manila', time: 'Board from 2:00 pm', note: 'Sail-away at 5:00 pm, then the welcome dinner.' },
    { port: 'At sea', time: 'Full day', note: 'Spa, pool deck, and a Filipino cooking class.' },
    { port: 'El Nido', time: 'Arrive 8:00 am', note: 'Kayak the Big and Small Lagoons in Bacuit Bay.' },
    { port: 'El Nido', time: 'Full day', note: 'Secret Beach by boat, then sunset at Nacpan.' },
    { port: 'El Nido', time: 'Disembark 9:00 am', note: 'Breakfast onboard before transfers.' },
  ],
  'CEB-BHL': [
    { port: 'Cebu', time: 'Board from 3:00 pm', note: 'Sail-away at 6:00 pm with dinner on deck.' },
    { port: 'Bohol', time: 'Arrive 8:00 am', note: 'Chocolate Hills, the tarsier sanctuary, and lunch on the Loboc River.' },
    { port: 'Panglao', time: 'Disembark 12:00 nn', note: 'A morning on Alona Beach before leaving the ship.' },
  ],
  'BTG-BCY': [
    { port: 'Batangas', time: 'Board from 2:00 pm', note: 'Sail-away at 5:00 pm, then the welcome dinner.' },
    { port: 'At sea', time: 'Full day', note: 'Crossing the Sibuyan Sea: pool deck, spa, and live music.' },
    { port: 'Boracay', time: 'Arrive 8:00 am', note: 'White Beach, then a paraw sail at sunset.' },
    { port: 'Boracay', time: 'Disembark 10:00 am', note: 'Breakfast onboard before transfers to Caticlan.' },
  ],
  'MNL-LOOP': [
    { port: 'Manila', time: 'Board from 2:00 pm', note: 'Sail-away at 5:00 pm, then the welcome dinner.' },
    { port: 'At sea', time: 'Full day', note: 'Spa, pool deck, and stargazing from the sun deck.' },
    { port: 'Puerto Princesa', time: 'Arrive 7:00 am', note: 'Paddle the Underground River, a UNESCO site.' },
    { port: 'Coron', time: 'Arrive 9:00 am', note: 'Kayangan Lake and the Twin Lagoon by tender.' },
    { port: 'At sea', time: 'Full day', note: 'The captain’s dinner on the way home.' },
    { port: 'Manila', time: 'Arrive 8:00 am', note: 'Disembark after breakfast.' },
  ],
}

/* ---------- deck plan: every cabin sleeps two ---------- */
const numbered = (prefix, first, count, step = 1) => Array.from({ length: count }, (_, i) => `${prefix}-${first + i * step}`)
export const ROOMS = {
  interior: numbered('I', 209, 12),
  ocean: numbered('O', 201, 8),
  balcony: numbered('B', 301, 5),
  suite: numbered('S', 401, 2),
}
export const roomClass = room => Object.keys(ROOMS).find(id => ROOMS[id].includes(room))
export const roomsNeeded = pax => Math.max(1, Math.ceil((Number(pax) || 1) / 2))

// Bow is to the right. Each row runs stern to bow; `span` is the width out of 12 columns.
export const DECKS = [
  { name: 'Deck 4 · Royal Deck', rows: [
    [{ label: 'Bridge', span: 4 }, { label: 'Sun deck', span: 4 }, { room: 'S-401', span: 4 }],
    [{ label: 'Spa', span: 4 }, { label: 'Sky lounge', span: 4 }, { room: 'S-402', span: 4 }],
  ] },
  { name: 'Deck 3 · Pearl Deck', rows: [
    [{ room: 'B-301', span: 2 }, { room: 'B-303', span: 2 }, { room: 'B-305', span: 2 }, { label: 'Dining room', span: 6 }],
    [{ room: 'B-302', span: 2 }, { room: 'B-304', span: 2 }, { label: 'Pool deck', span: 8 }],
  ] },
  { name: 'Deck 2 · Coral Deck', rows: [
    [0, 2, 4, 6].map(i => ({ room: ROOMS.ocean[i], span: 3 })),
    [0, 2, 4, 6, 8, 10].map(i => ({ room: ROOMS.interior[i], span: 2 })),
    [1, 3, 5, 7, 9, 11].map(i => ({ room: ROOMS.interior[i], span: 2 })),
    [1, 3, 5, 7].map(i => ({ room: ROOMS.ocean[i], span: 3 })),
  ] },
]

// Which booking holds each cabin on a sailing. Bookings without saved cabins get the first free ones, oldest booking first.
export function roomsTaken(bookings, routeId, date) {
  const taken = new Map()
  bookings
    .filter(booking => booking.status === 'Confirmed' && booking.routeId === routeId && booking.date === date)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .forEach(booking => {
      const list = ROOMS[booking.cabinId] || []
      const mine = (booking.rooms || []).filter(room => list.includes(room) && !taken.has(room))
      for (const room of list) {
        if (mine.length >= roomsNeeded(booking.pax)) break
        if (!taken.has(room) && !mine.includes(room)) mine.push(room)
      }
      mine.forEach(room => taken.set(room, booking.ref))
    })
  return taken
}

export const roomsOf = (booking, bookings) =>
  [...roomsTaken(bookings, booking.routeId, booking.date)].filter(([, ref]) => ref === booking.ref).map(([room]) => room)

// The guest's preferred cabin first, then the nearest free ones in the same class.
export function assignRooms(bookings, { routeId, date, cabinId, pax, room }) {
  const taken = roomsTaken(bookings, routeId, date)
  const free = (ROOMS[cabinId] || []).filter(item => !taken.has(item))
  const start = free.includes(room) ? room : free[0]
  if (!start) return []
  const index = ROOMS[cabinId].indexOf(start)
  return free.sort((a, b) => Math.abs(ROOMS[cabinId].indexOf(a) - index) - Math.abs(ROOMS[cabinId].indexOf(b) - index)).slice(0, roomsNeeded(pax))
}

/* ---------- changes, cancellations and refunds ---------- */
export const CHANGE_FEE = 1000
export const CHANGE_CUTOFF_DAYS = 7
export const daysUntil = (date, from) => Math.round((toDate(date) - toDate(from)) / 864e5)

export const amountPaid = booking => booking.payment?.status === 'Unpaid' ? 0 : booking.breakdown.total

// Free 30 days out, 20% inside 30 days, 50% in the last week.
export function cancelTerms(booking, today) {
  const days = daysUntil(booking.date, today)
  const percent = days >= 30 ? 0 : days >= 7 ? 20 : 50
  const paid = amountPaid(booking)
  const fee = Math.round(booking.breakdown.total * percent) / 100
  return { days, percent, fee, paid, refund: Math.max(0, Math.round((paid - fee) * 100) / 100), sailed: days < 0 }
}

/* ---------- payment (no real charge is ever made) ---------- */
export const PAYMENT_METHODS = [
  { id: 'gcash', name: 'GCash', kind: 'wallet', hint: 'Pay with your GCash wallet' },
  { id: 'maya', name: 'Maya', kind: 'wallet', hint: 'Pay with your Maya wallet' },
  { id: 'card', name: 'Card', kind: 'card', hint: 'Visa or Mastercard' },
  { id: 'pier', name: 'Pay at the pier', kind: 'later', hint: 'Reserve now, settle on boarding day' },
]

function luhn(digits) {
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i])
    if (i % 2) n = n * 2 > 9 ? n * 2 - 9 : n * 2
    sum += n
  }
  return sum % 10 === 0
}

export function paymentErrors(method, fields, now = new Date()) {
  const kind = PAYMENT_METHODS.find(item => item.id === method)?.kind
  const errors = {}
  if (!kind) errors.method = 'Choose how to pay.'
  if (kind === 'wallet') {
    if (!/^09\d{9}$/.test(fields.mobile || '')) errors.payMobile = 'Use the format 09XXXXXXXXX (11 digits).'
    if (!/^\d{6}$/.test(fields.code || '')) errors.payCode = 'Enter the 6-digit code.'
  }
  if (kind === 'card') {
    const number = (fields.number || '').replace(/\s/g, '')
    if (!/^\d{13,19}$/.test(number) || !luhn(number)) errors.payNumber = 'Enter a valid card number.'
    if (!(fields.holder || '').trim()) errors.payHolder = 'Enter the name on the card.'
    const expiry = /^(\d{2})\s*\/\s*(\d{2})$/.exec(fields.expiry || '')
    const month = expiry && Number(expiry[1])
    if (!expiry || month < 1 || month > 12) errors.payExpiry = 'Use MM/YY.'
    else if (new Date(2000 + Number(expiry[2]), month, 1) <= now) errors.payExpiry = 'This card has expired.'
    if (!/^\d{3,4}$/.test(fields.cvv || '')) errors.payCvv = 'Enter the 3 or 4 digits.'
  }
  return errors
}

export function paymentRecord(method, fields, total) {
  const item = PAYMENT_METHODS.find(entry => entry.id === method)
  const tail = item.kind === 'card' ? fields.number.replace(/\s/g, '').slice(-4) : item.kind === 'wallet' ? fields.mobile.slice(-4) : ''
  return {
    method, label: item.name, status: item.kind === 'later' ? 'Unpaid' : 'Paid', amount: total,
    detail: tail ? `ending ${tail}` : '', at: new Date().toISOString(),
  }
}

/* ---------- occupancy calendar ---------- */
export function monthGrid(year, month) {
  const first = new Date(year, month, 1)
  const days = new Date(year, month + 1, 0).getDate()
  const cells = Array.from({ length: first.getDay() }, () => null)
  for (let day = 1; day <= days; day++) cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
  return cells
}

export const cabinName = id => CABINS.find(cabin => cabin.id === id)?.name || id
