import { VOUCHERS } from './domain.js'

export const CATALOG_KEY = 'andromeda_catalog_v1'

export const voucherLabel = voucher => voucher.type === 'percent'
  ? `${Math.round(voucher.value * 100)}% off`
  : `₱${Number(voucher.value).toLocaleString('en-PH')} off`

export const defaultPricing = () => ({ earlyBird: { active: false, days: 60, percent: 10 }, sailings: {} })

// Admin changes are stored on top of the voyages and vouchers defined in domain.js.
export const defaultCatalog = () => ({
  vouchers: Object.fromEntries(Object.entries(VOUCHERS).map(([code, voucher]) => [code, { ...voucher, active: true }])),
  sailings: {},
  pricing: defaultPricing(),
})

export function readCatalog(raw) {
  const base = defaultCatalog()
  try {
    const value = JSON.parse(raw === undefined ? localStorage.getItem(CATALOG_KEY) : raw)
    if (!value || typeof value !== 'object') return base
    return {
      vouchers: { ...base.vouchers, ...value.vouchers }, sailings: value.sailings || {},
      pricing: { earlyBird: { ...base.pricing.earlyBird, ...value.pricing?.earlyBird }, sailings: value.pricing?.sailings || {} },
    }
  } catch {
    return base
  }
}

export const allSailings = (route, catalog) => [...new Set([...route.dates, ...(catalog.sailings[route.id]?.added || [])])].sort()
export const isClosed = (routeId, date, catalog) => !!catalog.sailings[routeId]?.closed?.includes(date)
export const openSailings = (route, catalog) => allSailings(route, catalog).filter(date => !isClosed(route.id, date, catalog))
export const activeVouchers = catalog => Object.fromEntries(Object.entries(catalog.vouchers).filter(([, voucher]) => voucher.active))

export function voucherError(code, type, amount, catalog) {
  if (!/^[A-Z0-9]{3,16}$/.test(code)) return 'Use 3 to 16 letters or numbers for the code.'
  if (Object.hasOwn(catalog.vouchers, code)) return 'That code already exists.'
  if (!Number.isFinite(amount) || amount <= 0) return 'Enter a discount amount above zero.'
  if (type === 'percent' && amount > 90) return 'Percent discounts can be 90% at most.'
  if (type === 'fixed' && amount > 100000) return 'Fixed discounts can be ₱100,000 at most.'
  return ''
}

export function sailingError(route, date, catalog, today) {
  if (!route) return 'Choose a voyage.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Choose a date.'
  if (date <= today) return 'Choose a date after today.'
  if (allSailings(route, catalog).includes(date)) return 'That sailing date is already listed.'
  return ''
}

export function withVoucher(catalog, code, voucher) {
  return { ...catalog, vouchers: { ...catalog.vouchers, [code]: voucher } }
}

export function withSailing(catalog, routeId, change) {
  const current = { added: [], closed: [], ...catalog.sailings[routeId] }
  return { ...catalog, sailings: { ...catalog.sailings, [routeId]: change(current) } }
}
