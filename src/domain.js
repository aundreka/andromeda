export const COMMONS_PAGE = file => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`;

export const PHOTOS = {
  hero:      'Four Seasons I Yacht.jpg',
  yacht:     'Yacht Lady Moura in Monaco.jpg',
  fleet:     'Three luxury yachts - Lady Anne, Lady Moura and Pelorus.jpg',
  pool:      'Festos Palace 5416.jpg',
  dining:    'Taransay Dining room.jpg',
  excursion: 'Isola di coron, lagune gemelle (twin lagoon) 05.jpg'
};

/* =========================================================
   DATA
   ========================================================= */
export const ROUTES = [
  { id:'MNL-CRN', name:'Manila to Coron', region:'Palawan', ports:['Manila','Coron'], nights:3,
    desc:'Shipwreck dives, Kayangan Lake, and towering limestone cliffs.',
    colors:['#1f5f8b','#0d2440'], photo:'Cayangan Lake, Coron Islands, Philippnes - panoramio.jpg', dates:['2026-12-05','2026-12-19','2027-01-09','2027-01-30','2027-02-20'] },
  { id:'MNL-ENI', name:'Manila to El Nido', region:'Palawan', ports:['Manila','El Nido'], nights:4,
    desc:'Island hopping through the hidden lagoons of Bacuit Bay.',
    colors:['#147a7a','#0b2a3a'], photo:'Island lagoon in Bacuit Bay, El Nido, Palawan, Philippines.jpg', dates:['2026-12-12','2026-12-26','2027-01-16','2027-02-06','2027-02-27'] },
  { id:'CEB-BHL', name:'Cebu to Bohol', region:'Visayas', ports:['Cebu','Bohol'], nights:2,
    desc:'The Chocolate Hills, tarsiers, and Panglao’s white sand.',
    colors:['#8a5a2b','#2a1a12'], photo:'Chocolate Hills - edit.jpg', dates:['2026-12-04','2026-12-11','2026-12-18','2027-01-08','2027-01-22'] },
  { id:'BTG-BCY', name:'Batangas to Boracay', region:'Aklan', ports:['Batangas','Boracay'], nights:3,
    desc:'White Beach sunsets, paraw sailing, and island nightlife.',
    colors:['#b5523b','#2b1030'], photo:'Sailing into The Sunset, Boracay, Philippines.jpg', dates:['2026-12-10','2026-12-28','2027-01-14','2027-02-04','2027-02-18'] },
  { id:'MNL-LOOP', name:'Palawan Grand Loop', region:'Palawan', ports:['Manila','Puerto Princesa','Coron','Manila'], nights:5,
    desc:'The Underground River and Coron’s reefs in one grand voyage.',
    colors:['#3b4f9c','#120f33'], photo:'Jungle lake at the entrance to Puerto Princesa Subterranean River Cave, Palawan, Philippines.jpg', dates:['2026-12-14','2027-01-04','2027-01-25','2027-02-15'] }
];

export const CABINS = [
  { id:'interior', name:'Interior',    rate:3500,  capacity:24, photo:'Cabin aboard Baltic Queen.jpg', desc:'Cozy inside cabin with a queen bed and ambient lighting.' },
  { id:'ocean',    name:'Ocean View',  rate:5500,  capacity:16, photo:'Cabin aboard Viking Grace with sea view.jpg', desc:'A picture window that frames the open sea.' },
  { id:'balcony',  name:'Balcony',     rate:8000,  capacity:10, photo:"Celebrity Apex, \"infinite veranda\" balcony staterooms that integrate the balcony patios into the cabins' structure.jpg", desc:'Your own private balcony for sunrise views.' },
  { id:'suite',    name:'Royal Suite', rate:15000, capacity:4,  photo:'Regal suite bedrooms, starboard side, looking aft (9250770556).jpg',  desc:'Spacious suite with lounge area and butler service.' }
];

export const ADDONS = [
  { id:'dining', icon:'utensils', name:'Dining Package',  price:2500, desc:'Access to all specialty restaurants' },
  { id:'spa', icon:'sparkles',    name:'Spa Access',      price:1800, desc:'Thermal suite and one massage' },
  { id:'shore', icon:'compass',  name:'Shore Excursion', price:3000, desc:'Guided island tour at each port' },
  { id:'wifi', icon:'wifi',   name:'Wi-Fi',           price:800,  desc:'Unlimited onboard internet' }
];

export const VOUCHERS = {
  ANDROMEDA10: { type:'percent', value:0.10, label:'10% off' },
  WELCOME500:  { type:'fixed',   value:500,  label:'₱500 off' },
  SUMMER15:    { type:'percent', value:0.15, label:'15% off' }
};

export const PWD_RATE = 0.20;
export const PORT_FEE = 750;          // per passenger
export const MAX_PAX = 6;
export const SHIP_CAPACITY = CABINS.reduce((total, cabin) => total + cabin.capacity, 0);
export const STORAGE_KEY = 'andromeda_bookings_v1';
export const STEP_NAMES = ['Select Cruise','Passenger Details','Discounts & Review','Summary & Receipt'];

// shortcut: trusts the browser's session, use server-verified authorization before accepting real reservations.
export const isAuthorized = session => session?.role === 'guest' || session?.role === 'admin';


const round2 = n => Math.round(n * 100) / 100;
export const fmt = n => '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits:2, maximumFractionDigits:2 });

export const toDate = iso => new Date(iso + 'T00:00:00');
export const fmtDate = iso => toDate(iso).toLocaleDateString('en-PH', { weekday:'short', month:'long', day:'numeric', year:'numeric' });
export const fmtDateTime = iso => new Date(iso).toLocaleString('en-PH', { month:'long', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' });
export function addDays(iso, n){
  const d = toDate(iso); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function passengerNameError(name){
  if (!name) return 'Full name is required.';
  if (!/^[A-Za-zÑñ\s]+$/.test(name)) return 'Use letters and spaces only.';
  if (name.replace(/\s/g, '').length < 2) return 'Please enter your full name.';
  return '';
}

export function validateBooking(draft, bookings, dates) {
  const errors = {}
  if (draft.step === 1) {
    const route = getRoute(draft.routeId)
    if (!route) errors.routeGrid = 'Choose a voyage.'
    else {
      if (!(dates || route.dates).includes(draft.date)) errors.departDate = 'Choose a listed sailing date.'
      else if (!getCabin(draft.cabinId)) errors.cabinGrid = 'Choose a cabin.'
      else if (draft.date && !remaining(bookings, draft.routeId, draft.date, draft.cabinId)) {
        errors.cabinGrid = 'That cabin class is sold out for this date.'
      }
    }
  }
  if (draft.step === 2) {
    const nameError = passengerNameError(draft.name.trim())
    if (nameError) errors.guestName = nameError
    if (!draft.email.trim()) errors.guestEmail = 'Email address is required.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(draft.email.trim())) errors.guestEmail = 'Enter a valid email, like name@email.com.'
    if (!draft.phone) errors.guestPhone = 'Mobile number is required.'
    else if (!/^09\d{9}$/.test(draft.phone)) errors.guestPhone = 'Use the format 09XXXXXXXXX (11 digits).'
    const left = remaining(bookings, draft.routeId, draft.date, draft.cabinId)
    if (!Number.isInteger(draft.pax) || draft.pax < 1 || draft.pax > MAX_PAX) errors.pax = `Guests must be between 1 and ${MAX_PAX}.`
    else if (draft.pax > left) errors.pax = `Only ${plural(left, 'slot')} left in ${getCabin(draft.cabinId).name} for this date.`
  }
  if (draft.step === 3 && draft.pwd) {
    const id = draft.pwdId.trim()
    if (!id) errors.pwdId = 'Enter the PWD ID number to claim the discount.'
    else if (!/^[A-Za-z0-9-]{4,20}$/.test(id)) errors.pwdId = 'Use 4 to 20 letters, numbers, or dashes.'
  }
  return errors
}


// `pricing` holds the admin's rules: a percent adjustment per sailing and an early-booking discount on the fare.
export function calculate(s, vouchers = VOUCHERS, pricing, now = new Date()){
  const route = getRoute(s.routeId), cabin = getCabin(s.cabinId);
  const pax = Number(s.pax) || 0;
  const nights = route ? route.nights : 0;
  const rateAdjust = (s.date && pricing?.sailings?.[`${s.routeId}|${s.date}`]) || 0;
  const rate = cabin ? round2(cabin.rate * (1 + rateAdjust / 100)) : 0;

  const base = rate * nights * pax;
  const early = pricing?.earlyBird;
  const earlyPercent = early?.active && s.date && (toDate(s.date) - now) / 864e5 >= early.days ? early.percent : 0;
  const earlyDiscount = round2(base * earlyPercent / 100);
  const addonsPer = s.addons.reduce((t, id) => t + getAddon(id).price, 0);
  const addonsTotal = addonsPer * pax;
  const subtotal = base - earlyDiscount + addonsTotal;

  const pwdDiscount = s.pwd ? round2(subtotal * PWD_RATE) : 0;
  const afterPwd = subtotal - pwdDiscount;

  let voucherDiscount = 0;
  const v = s.voucher && vouchers[s.voucher];
  if (v){
    voucherDiscount = v.type === 'percent' ? round2(afterPwd * v.value) : Math.min(v.value, afterPwd);
  }
  const portFees = PORT_FEE * pax;
  const total = round2(afterPwd - voucherDiscount + portFees);

  return { rate, rateAdjust, nights, pax, base, earlyPercent, earlyDiscount, addonsPer, addonsTotal, subtotal, pwdDiscount,
           voucherCode:s.voucher, voucherDiscount, portFee:PORT_FEE, portFees, total };
}

function makeRef(bookings){
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let ref;
  do {
    ref = `ARC-${ymd}-` + Array.from({ length:4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  } while (bookings.some(b => b.ref === ref));
  return ref;
}

export function createBookingRecord(s, createdBy, bookings, vouchers = VOUCHERS, pricing, extra = {}){
  const r = getRoute(s.routeId), c = getCabin(s.cabinId);
  return {
    ref:makeRef(bookings),
    createdAt:new Date().toISOString(),
    status:'Confirmed',
    createdBy,                                   // 'guest' (online) or 'admin' (front desk)
    guest:{ name:s.name.trim().replace(/\s+/g, ' '), email:s.email.trim(), phone:s.phone },
    pax:s.pax,
    routeId:r.id, routeName:r.name, ports:r.ports, nights:r.nights,
    date:s.date, returnDate:addDays(s.date, r.nights),
    cabinId:c.id, cabinName:c.name,
    addons:s.addons.map(id => ({ name:getAddon(id).name, price:getAddon(id).price })),
    pwd:s.pwd, pwdId:s.pwd ? s.pwdId.trim() : '',
    voucher:s.voucher,
    breakdown:calculate(s, vouchers, pricing),
    ...extra                                     // rooms and payment
  };
}

export const freshState = () => ({
  step:1, routeId:null, date:'', cabinId:null,
  name:'', email:'', phone:'', pax:1, addons:[],
  pwd:false, pwdId:'', voucher:null, room:null
});

export const getRoute = id => ROUTES.find(r => r.id === id);
export const getCabin = id => CABINS.find(c => c.id === id);
export const getAddon = id => ADDONS.find(a => a.id === id);

export function remaining(bookings, routeId, date, cabinId){
  const cabin = getCabin(cabinId);
  const used = bookings
    .filter(b => b.status === 'Confirmed' && b.routeId === routeId && b.date === date && b.cabinId === cabinId)
    .reduce((t, b) => t + b.pax, 0);
  return Math.max(0, cabin.capacity - used);
}

export const bookedBy = b => b.createdBy || 'guest';
export const bookedVia = b => bookedBy(b) === 'admin' ? 'Front desk (Admin)' : 'Online (Guest)';

const STARTER_GUESTS = [
  'Marisol Dela Cruz', 'Paolo Reyes', 'Hannah Lim', 'Jerome Tan', 'Corazon Villanueva',
  'Miguel Aquino', 'Bea Santos', 'Rafael Garcia', 'Liza Mendoza', 'Carlo Ramos'
];

// Reservations a fresh browser starts with, so availability and the dashboard have something to show.
export function starterBookings(existing){
  const bookings = [...existing];
  const vouchers = [null, 'ANDROMEDA10', null, 'WELCOME500', 'SUMMER15'];
  for (let i = 0; i < STARTER_GUESTS.length; i++) {
    const r = ROUTES[i % ROUTES.length], date = r.dates[i % 2], c = CABINS[(i * 3) % CABINS.length];
    const pax = 1 + (i % 3);
    if (remaining(bookings, r.id, date, c.id) < pax) continue;
    const name = STARTER_GUESTS[i];
    const s = {
      routeId:r.id, date, cabinId:c.id, name,
      email:`${name.toLowerCase().replace(/ /g, '.')}@example.com`, phone:`0917 555 01${String(i + 10)}`,
      pax, addons:ADDONS.filter((a, j) => (i + j) % 3 === 0).map(a => a.id),
      pwd:i % 4 === 1, pwdId:i % 4 === 1 ? `PWD-13-7400-00${i + 1}` : '', voucher:vouchers[i % vouchers.length]
    };
    const bk = createBookingRecord(s, i % 3 === 0 ? 'admin' : 'guest', bookings);
    bk.createdAt = new Date(Date.now() - (i * 2.9 + 0.4) * 864e5).toISOString();   // spread over four weeks
    if (i === 5 || i === 8){ bk.status = 'Cancelled'; bk.cancelledAt = new Date().toISOString(); }
    bookings.unshift(bk);
  }
  return bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
