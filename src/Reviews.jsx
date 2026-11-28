import { useState } from 'react'
import { fmtDate, getRoute, ROUTES } from './domain.js'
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
      {review.photo && <img className="review-photo" src={review.photo} alt={`Photo shared by ${review.name}`} loading="lazy" />}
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
        <ul className="review-routes" aria-label="Rating by voyage">
          {ROUTES.map(route => ({ route, list: all.filter(review => review.routeId === route.id) })).filter(item => item.list.length).map(({ route, list }) => (
            <li key={route.id}><span>{route.name}</span>
              <span className="bar" role="img" aria-label={`${averageRating(list).toFixed(1)} out of 5 from ${list.length} reviews`}><span style={{ width: `${averageRating(list) / 5 * 100}%` }} /></span>
              <strong>{averageRating(list).toFixed(1)}</strong></li>
          ))}
        </ul>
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
  const [photo, setPhoto] = useState('')
  const booking = open.find(item => item.ref === ref) || open[0]

  if (!booking) {
    return <p className="muted small">{bookings.some(item => item.status === 'Confirmed') ? 'You’ve reviewed all your bookings.' : 'Reviews open once you have a confirmed booking.'}</p>
  }

  function submit(event) {
    event.preventDefault()
    const problem = reviewError({ rating, text })
    setError(problem)
    if (problem) return
    onSubmit(booking, { rating, text, photo })
    setPhoto('')
    setRating(0)
    setText('')
    setRef('')
  }

  // Shrinks the chosen picture in the browser so it stays small enough to keep.
  function choosePhoto(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file || !file.type.startsWith('image/')) return
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, 720 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      setPhoto(canvas.toDataURL('image/jpeg', 0.72))
      URL.revokeObjectURL(image.src)
    }
    image.onerror = () => setError('That picture couldn’t be read. Try a JPG or PNG.')
    image.src = URL.createObjectURL(file)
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
              <Icon name="star" /><span className="sr-only">{star}: {RATING_LABELS[star]}</span>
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
      <div className="field review-upload">
        <label htmlFor="reviewPhoto" className="btn btn-ghost btn-sm"><Icon name="plus" /> {photo ? 'Replace photo' : 'Add a photo'}</label>
        <input id="reviewPhoto" className="sr-only" type="file" accept="image/*" onChange={choosePhoto} />
        {photo && <><img src={photo} alt="Your photo" /><button type="button" className="text-link" onClick={() => setPhoto('')}>Remove</button></>}
      </div>
      <p className="field-error" role="alert">{error}</p>
      <button type="submit" className="btn btn-sm">Post review</button>
    </form>
  )
}
