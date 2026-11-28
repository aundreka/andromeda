import { useEffect, useRef, useState } from 'react'
import { plural } from './domain.js'
import { FieldError, HERO_BACKGROUND, Icon } from './ui.jsx'

// Staff accounts: the manager sees everything, the front desk handles reservations and boarding.
const STAFF = {
  admin: { password: 'admin', session: { role: 'admin', name: 'Admin' } },
  frontdesk: { password: 'frontdesk', session: { role: 'admin', level: 'desk', name: 'Front desk' } },
}

export default function SignIn({ onSignIn, onCancel, returnFocus, adminAttempts }) {
  const formName = useRef(null)
  const formPassword = useRef(null)
  const card = useRef(null)
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    formName.current.focus()
    return () => { if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true }) }
  }, [returnFocus])

  function keyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
    }
    if (event.key !== 'Tab') return
    const items = card.current.querySelectorAll('button, input')
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
      event.preventDefault()
      const target = event.shiftKey ? last : first
      target.focus()
    }
  }

  function reject(nextErrors, field) {
    setErrors(nextErrors)
    card.current.classList.remove('shake')
    void card.current.offsetWidth
    card.current.classList.add('shake')
    field.focus()
  }

  function submit(event) {
    event.preventDefault()
    const displayName = name.trim().replace(/\s+/g, ' ')
    const nextErrors = {}
    if (!displayName) nextErrors.name = 'Enter your name.'
    if (!password.trim()) nextErrors.password = 'Enter your password.'
    if (nextErrors.name || nextErrors.password) {
      reject(nextErrors, nextErrors.name ? formName.current : formPassword.current)
      return
    }

    const staff = STAFF[displayName.toLowerCase()]
    if (!staff) {
      onSignIn({ role: 'guest', name: displayName })
      return
    }

    const attempts = adminAttempts.current
    const now = Date.now()
    if (now < attempts.lockUntil) {
      const seconds = Math.ceil((attempts.lockUntil - now) / 1000)
      reject({ password: `Too many attempts. Try again in ${plural(seconds, 'second')}.` }, formPassword.current)
      formPassword.current.select()
      return
    }
    if (password !== staff.password) {
      attempts.failed++
      if (attempts.failed === 3) {
        attempts.lockUntil = now + 15000
        attempts.failed = 0
        nextErrors.password = 'Too many attempts. Try again in 15 seconds.'
      } else {
        nextErrors.password = `Incorrect password. ${plural(3 - attempts.failed, 'attempt')} left.`
      }
      reject(nextErrors, formPassword.current)
      formPassword.current.select()
      return
    }
    attempts.failed = 0
    onSignIn(staff.session)
  }

  return (
    <div className="auth" id="authScreen" role="dialog" aria-modal="true" aria-labelledby="authLead" onKeyDown={keyDown}>
      <div className="auth-bg" id="authBg" style={{ backgroundImage: HERO_BACKGROUND }} />
      <div className="auth-card" id="authCard" ref={card}>
        <button type="button" className="btn btn-ghost btn-sm auth-back" onClick={onCancel}><Icon name="arrow-left" /> Continue browsing</button>
        <div className="auth-brand">
          <span className="logo" aria-hidden="true"><Icon name="brand" className="brand" /></span>
          <h1>Andromeda Royalty Cruise</h1>
        </div>
        <h2 className="auth-lead" id="authLead">Sign in</h2>
        <form className="auth-form" id="loginForm" noValidate onSubmit={submit}>
          <div className="field">
            <label htmlFor="loginName">Name</label>
            <div className="input-ic">
              <Icon name="user" />
              <input id="loginName" ref={formName} className={`input${errors.name ? ' invalid' : ''}`} type="text" autoComplete="username" required
                value={name} aria-invalid={errors.name ? true : undefined} aria-describedby="loginName-error"
                onChange={event => { setName(event.target.value); setErrors({}) }} />
            </div>
            <FieldError id="loginName" error={errors.name} />
          </div>
          <div className="field">
            <label htmlFor="loginPassword">Password</label>
            <div className="input-ic">
              <Icon name="lock" />
              <input id="loginPassword" ref={formPassword} className={`input${errors.password ? ' invalid' : ''}`}
                type={visible ? 'text' : 'password'} autoComplete="current-password" required value={password}
                aria-invalid={errors.password ? true : undefined} aria-describedby="loginPassword-error"
                onChange={event => { setPassword(event.target.value); setErrors(current => ({ ...current, password: '' })) }} />
              <button type="button" className="pw-toggle" id="pwToggle" aria-label={visible ? 'Hide password' : 'Show password'}
                aria-controls="loginPassword" onClick={() => setVisible(current => !current)}><Icon name={visible ? 'eye-off' : 'eye'} /></button>
            </div>
            <FieldError id="loginPassword" error={errors.password} />
          </div>
          <button type="submit" className="btn btn-block">Sign in</button>
        </form>
      </div>
    </div>
  )
}
