import { Fragment, useEffect, useRef, useState } from 'react'
import { fmt, PHOTOS, plural } from './domain.js'
import PHOTO_FILES from './photos.json'

// Photos are self-hosted WebP copies in public/photos at these widths, so slow connections fetch only what they need.
const WIDTHS = [480, 800, 1280]
const photoUrl = (file, width) => `${import.meta.env.BASE_URL}photos/${PHOTO_FILES[file].slug}-${width}.webp`
const fit = (width, sizes = WIDTHS) => sizes.find(size => size >= width) || sizes[sizes.length - 1]

const heroWidth = window.innerWidth <= 700 ? 800 : window.innerWidth <= 1500 ? 1280 : 1920
export const HERO_BACKGROUND =
  `url("${photoUrl(PHOTOS.hero, heroWidth)}"), url("${PHOTO_FILES[PHOTOS.hero].blur}"), linear-gradient(160deg,#16365c,#0b1426 65%)`

export function Icon({ name, className = '' }) {
  return <svg className={`icon ${className}`} aria-hidden="true"><use href={`#i-${name}`} /></svg>
}

export function Photo({ file, width, alt = '', ...props }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  // `width` is the largest size the image is shown at, in device pixels; phones get the full-width rule.
  return <img {...props} src={photoUrl(file, fit(width))} srcSet={WIDTHS.map(size => `${photoUrl(file, size)} ${size}w`).join(', ')}
    sizes={`(max-width: 680px) 100vw, ${Math.round(width / 2)}px`} alt={alt} loading="lazy" decoding="async"
    style={{ background: `url("${PHOTO_FILES[file].blur}") center / cover` }} onError={() => setFailed(true)} />
}

export function Highlight({ text, tokens }) {
  if (!tokens.length) return text
  const escaped = tokens.map(token => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const parts = text.split(new RegExp(`(${escaped.join('|')})`, 'gi'))
  return parts.map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : <Fragment key={i}>{part}</Fragment>)
}

export function Search({ id, label, placeholder, value, onChange, showClear = true }) {
  const input = useRef(null)
  function clear() {
    onChange('')
    input.current.focus()
  }
  return (
    <div className="search" role="search">
      <label htmlFor={id} className="sr-only">{label}</label>
      <Icon name="search" className="search-ic" />
      <input id={id} ref={input} type="search" value={value} placeholder={placeholder} autoComplete="off"
        onChange={e => onChange(e.target.value)} onKeyDown={e => {
          if (e.key === 'Escape' && value) {
            e.preventDefault()
            clear()
          }
        }} />
      {showClear && value.trim() && <button type="button" id={`${id}Clear`} className="search-clear" aria-label="Clear search" onClick={clear}><Icon name="x" /></button>}
    </div>
  )
}

export function FieldError({ id, error }) {
  return <p className="field-error" id={`${id}-error`} aria-live="polite">{error}</p>
}

export function Empty({ icon, title, children }) {
  return (
    <div className="empty">
      <span className="empty-ic"><Icon name={icon} /></span>
      {title && <h4>{title}</h4>}
      {children}
    </div>
  )
}

export function Breakdown({ fare }) {
  return (
    <table className="breakdown"><tbody>
      <tr><th scope="row">Base fare<small>{fmt(fare.rate)} × {plural(fare.nights, 'night')} × {plural(fare.pax, 'guest')}</small></th><td>{fmt(fare.base)}</td></tr>
      {fare.earlyDiscount > 0 && <tr className="discount"><th scope="row">Early booking ({fare.earlyPercent}%)</th><td>−{fmt(fare.earlyDiscount)}</td></tr>}
      {fare.addonsTotal > 0 && <tr><th scope="row">Add-ons<small>{fmt(fare.addonsPer)} × {plural(fare.pax, 'guest')}</small></th><td>{fmt(fare.addonsTotal)}</td></tr>}
      <tr className="subtotal"><th scope="row">Subtotal</th><td>{fmt(fare.subtotal)}</td></tr>
      {fare.pwdDiscount > 0 && <tr className="discount"><th scope="row">PWD discount (20%)</th><td>−{fmt(fare.pwdDiscount)}</td></tr>}
      {fare.voucherDiscount > 0 && <tr className="discount"><th scope="row">Voucher <span className="code">{fare.voucherCode}</span></th><td>−{fmt(fare.voucherDiscount)}</td></tr>}
      <tr><th scope="row">Port fees &amp; taxes<small>{fmt(fare.portFee)} × {plural(fare.pax, 'guest')}</small></th><td>{fmt(fare.portFees)}</td></tr>
      <tr className="total"><th scope="row">Total</th><td>{fmt(fare.total)}</td></tr>
    </tbody></table>
  )
}

const TOAST_ICONS = { success: 'check', error: 'x', warning: 'alert-triangle', info: 'info' }

function Toast({ toast, onClose }) {
  const { id, type, title, message, duration } = toast
  useEffect(() => {
    const timer = setTimeout(() => onClose(id), duration)
    return () => clearTimeout(timer)
  }, [id, duration, onClose])
  return (
    <div className={`toast toast-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <span className="toast-icon"><Icon name={TOAST_ICONS[type]} /></span>
      <div className="toast-body"><strong>{title}</strong>{message && <p>{message}</p>}</div>
      <button type="button" className="toast-close" aria-label="Dismiss notification" onClick={() => onClose(id)}><Icon name="x" /></button>
      <span className="toast-timer" style={{ animationDuration: `${duration}ms` }} />
    </div>
  )
}

export function ToastStack({ toasts, onClose }) {
  return <div className="toast-stack" id="toastStack" aria-live="polite">{toasts.map(toast => <Toast key={toast.id} toast={toast} onClose={onClose} />)}</div>
}

export function Dialog({ options, onClose }) {
  const box = useRef(null)
  const cancel = useRef(null)
  const confirm = useRef(null)
  const danger = options.variant === 'danger'
  useEffect(() => {
    const previous = document.activeElement
    document.body.classList.add('modal-open')
    const initial = danger ? cancel : confirm
    initial.current?.focus()
    return () => {
      document.body.classList.remove('modal-open')
      if (previous?.isConnected && !document.activeElement?.closest('#authScreen')) previous.focus()
    }
  }, [danger])
  function keyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }
    if (event.key !== 'Tab') return
    const items = box.current.querySelectorAll('button:not([disabled]), a[href], input, select, textarea, [tabindex="0"]')
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
      event.preventDefault()
      const target = event.shiftKey ? last : first
      target.focus()
    }
  }
  return (
    <div className="modal-backdrop open" id="modal" onClick={e => { if (e.target === e.currentTarget) onClose() }} onKeyDown={keyDown}>
      <div ref={box} className={`modal${options.wide ? ' wide' : ''}`} id="modalBox" role="dialog" aria-modal="true" aria-labelledby="modalTitle" aria-describedby="modalBody">
        {!options.wide && <div className={`modal-icon${danger ? ' danger' : ''}`} id="modalIcon" aria-hidden="true"><Icon name={options.icon || 'help'} /></div>}
        <h3 id="modalTitle">{options.title}</h3>
        <div className="modal-body" id="modalBody">{options.content}</div>
        <div className="modal-actions">
          {!options.info && <button ref={cancel} type="button" className="btn btn-ghost" id="modalCancel" onClick={onClose}>{options.cancelText || 'Cancel'}</button>}
          <button ref={confirm} type="button" className={`btn${danger ? ' btn-danger' : ''}`} id="modalConfirm" onClick={() => {
            if (!options.keepOpen) onClose()
            options.onConfirm?.()
          }}>{options.confirmText || 'Confirm'}</button>
        </div>
      </div>
    </div>
  )
}
