import assert from 'node:assert/strict'
import test from 'node:test'
import { calculate, createBookingRecord, freshState, ROUTES } from '../src/domain.js'
import { assignRooms, cancelTerms, paymentErrors, ROOMS, roomsNeeded, roomsOf, roomsTaken } from '../src/trip.js'

const route = ROUTES[0]
const draft = { ...freshState(), routeId: route.id, date: route.dates[0], cabinId: 'balcony', name: 'Test Guest', email: 'guest@example.com', phone: '09170000000', pax: 2 }
const record = (extra = {}, bookings = []) => createBookingRecord({ ...draft, ...extra }, 'guest', bookings)

test('cabins are assigned without clashes and honour the preferred cabin', () => {
  const first = { ...record(), rooms: ['B-303'] }
  const picked = assignRooms([first], { ...draft, pax: 3, room: 'B-303' })
  assert.equal(picked.length, roomsNeeded(3))
  assert.ok(!picked.includes('B-303'))
  assert.deepEqual(assignRooms([first], { ...draft, room: 'B-305' }), ['B-305'])
  const second = { ...record({}, [first]), createdAt: '2999-01-01T00:00:00.000Z' }
  const taken = roomsTaken([first, second], route.id, draft.date)
  assert.equal(taken.get('B-303'), first.ref)
  assert.deepEqual(roomsOf(second, [first, second]), [ROOMS.balcony[0]])
})

test('cancellation fees follow the days left before sailing', () => {
  const booking = { ...record(), payment: { status: 'Paid' } }
  const total = booking.breakdown.total
  assert.equal(cancelTerms(booking, '2026-10-01').refund, total)
  assert.equal(cancelTerms(booking, '2026-11-20').fee, total * 0.2)
  assert.equal(cancelTerms(booking, '2026-12-03').refund, total * 0.5)
  assert.equal(cancelTerms({ ...booking, payment: { status: 'Unpaid' } }, '2026-12-03').refund, 0)
})

test('payment details are checked per method', () => {
  assert.deepEqual(paymentErrors('pier', {}), {})
  assert.deepEqual(Object.keys(paymentErrors('gcash', { mobile: '0917', code: '12' })), ['payMobile', 'payCode'])
  assert.deepEqual(paymentErrors('maya', { mobile: '09171234567', code: '123456' }), {})
  const card = { number: '4242 4242 4242 4242', holder: 'Test Guest', expiry: '12/30', cvv: '123' }
  assert.deepEqual(paymentErrors('card', card, new Date('2026-11-28')), {})
  assert.ok(paymentErrors('card', { ...card, number: '4242 4242 4242 4241' }).payNumber)
  assert.ok(paymentErrors('card', { ...card, expiry: '01/25' }, new Date('2026-11-28')).payExpiry)
})

test('pricing rules adjust the fare', () => {
  const plain = calculate(draft)
  const pricing = { earlyBird: { active: true, days: 30, percent: 10 }, sailings: { [`${route.id}|${draft.date}`]: 20 } }
  const far = calculate(draft, undefined, pricing, new Date('2026-09-01'))
  assert.equal(far.rate, plain.rate * 1.2)
  assert.equal(far.earlyDiscount, far.base * 0.1)
  assert.equal(calculate(draft, undefined, pricing, new Date('2026-12-01')).earlyDiscount, 0)
})
