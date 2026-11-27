import { useState } from 'react'
import { fmtDate, getRoute } from './domain.js'
import { averageRating, FEATURED_REVIEWS, REVIEW_MAX, reviewError } from './reviews.js'
import { Icon } from './ui.jsx'

const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']
const PAGE = 6

export function Stars({ rating }) {
  return (
    <span className="stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(star => <Icon key={star} name="star" className={star <= Math.round(rating) ? 'on' : ''} />)}
    </span>
  )
}

function ReviewCard({ review, index }) {
  return (
    <article className="review" style={{ '--i': index % 3 }}>
      <div className="review-top"><Stars rating={review.rating} /></div>
      <p className="review-text">{review.text}</p>
      <footer><strong>{review.name}</strong><span>{getRoute(review.routeId)?.name} · {fmtDate(review.createdAt.slice(0, 10)).replace(/^\w+, /, '')}</span></footer>
      {review.reply && <p className="review-reply"><strong>Andromeda replied</strong>{review.reply.text}</p>}
    </article>
  )
}

export function ReviewList({ reviews }) {
  const [expanded, setExpanded] = useState(false)
  const all = [...reviews.filter(review => review.status !== 'pending'), ...FEATURED_REVIEWS]
  const shown = expanded ? all : all.slice(0, PAGE)
  return (
    <>
      <div className="review-summary">
        <strong>{averageRating(all).toFixed(1)}</strong>
        <div><Stars rating={averageRating(all)} /><span>{all.length} reviews</span></div>
      </div>
      <div className="review-grid-list">{shown.map((review, index) => <ReviewCard key={review.id} review={review} index={index} />)}</div>
      {all.length > PAGE && <button type="button" className="text-link review-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show fewer' : `Show all ${all.length}`}
      </button>}
    </>
  )
}

export function ReviewForm({ bookings, reviews, onSubmit }) {
  const open = bookings.filter(booking => booking.status === 'Confirmed' && !reviews.some(review => review.ref === booking.ref))
  const [ref, setRef] = useState('')
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const booking = open.find(item => item.ref === ref) || open[0]

  if (!booking) {
    return <p className="muted small">{bookings.some(item => item.status === 'Confirmed') ? 'You’ve reviewed all your bookings.' : 'Reviews open once you have a confirmed booking.'}</p>
  }

  function submit(event) {
    event.preventDefault()
    const problem = reviewError({ rating, text })
    setError(problem)
    if (problem) return
    onSubmit(booking, { rating, text })
    setRating(0)
    setText('')
    setRef('')
  }

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="reviewBooking">Voyage</label>
        <select id="reviewBooking" className="input" value={booking.ref} onChange={event => setRef(event.target.value)}>
          {open.map(item => <option key={item.ref} value={item.ref}>{item.routeName} · {fmtDate(item.date)}</option>)}
        </select>
      </div>
      <fieldset className="star-input">
        <legend className="label">Rating</legend>
        <div className="star-row">
          {[1, 2, 3, 4, 5].map(star => (
            <label key={star} className={star <= rating ? 'on' : ''} title={RATING_LABELS[star]}>
              <input type="radio" name="rating" className="sr-only" value={star} checked={rating === star} onChange={() => setRating(star)} />
              <Icon name="star" /><span className="sr-only">{star} — {RATING_LABELS[star]}</span>
            </label>
          ))}
          <span className="star-label" aria-hidden="true">{RATING_LABELS[rating]}</span>
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="reviewText">Your review</label>
        <textarea id="reviewText" className="input" rows={4} maxLength={REVIEW_MAX} value={text} aria-describedby="reviewHint"
          onChange={event => setText(event.target.value)} />
        <p className="hint" id="reviewHint">{text.trim().length} / {REVIEW_MAX} · Shown with your first name and last initial.</p>
      </div>
      <p className="field-error" role="alert">{error}</p>
      <button type="submit" className="btn btn-sm">Post review</button>
    </form>
  )
}
