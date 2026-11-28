export const REVIEWS_KEY = 'andromeda_reviews_v1'
export const REVIEW_MIN = 10
export const REVIEW_MAX = 500

// Demo content: written for this project, not collected from real guests.
export const FEATURED_REVIEWS = [
  { id: 'featured-1', name: 'Marisol D.', routeId: 'MNL-CRN', rating: 5, createdAt: '2026-10-18',
    text: 'Kayangan Lake before the day boats arrived was worth the early call. Our Ocean View cabin was quiet even with the engines running.' },
  { id: 'featured-2', name: 'Paolo R.', routeId: 'MNL-ENI', rating: 5, createdAt: '2026-10-04',
    text: 'Four nights felt right for Bacuit Bay. The crew remembered how I take my coffee by the second morning.' },
  { id: 'featured-3', name: 'Hannah L.', routeId: 'CEB-BHL', rating: 4, createdAt: '2026-09-21',
    text: 'Short trip, well paced. I wanted more time in Panglao, but the Chocolate Hills stop was handled smoothly.' },
  { id: 'featured-4', name: 'Jerome T.', routeId: 'BTG-BCY', rating: 5, createdAt: '2026-09-09',
    text: 'We booked the Balcony cabin for the sunsets and used it every evening. Dinner on the last night was the best meal of the trip.' },
  { id: 'featured-5', name: 'Corazon V.', routeId: 'MNL-LOOP', rating: 4, createdAt: '2026-08-30',
    text: 'The Underground River tour is the reason to take the loop. Wi-Fi dropped between ports, so download what you need first.' },
  { id: 'featured-6', name: 'Miguel A.', routeId: 'MNL-CRN', rating: 5, createdAt: '2026-08-12',
    text: 'I travel with a wheelchair. The PWD discount went through without fuss and the staff planned every tender transfer with me.' },
]

export function readReviews(raw) {
  try {
    const value = JSON.parse(raw === undefined ? localStorage.getItem(REVIEWS_KEY) : raw)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

export function reviewError({ rating, text }) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return 'Choose a star rating.'
  const length = text.trim().length
  if (length < REVIEW_MIN) return `Write at least ${REVIEW_MIN} characters.`
  if (length > REVIEW_MAX) return `Keep it under ${REVIEW_MAX} characters.`
  return ''
}

export function createReview(booking, { rating, text, photo }) {
  const [first, ...rest] = booking.guest.name.split(' ')
  const last = rest.at(-1)
  return {
    id: `review-${booking.ref}`,
    ref: booking.ref,
    name: last ? `${first} ${last[0]}.` : first,
    routeId: booking.routeId,
    rating,
    text: text.trim().replace(/\s+/g, ' '),
    status: 'pending',
    photo: photo || undefined,
    createdAt: new Date().toISOString(),
  }
}

export function averageRating(reviews) {
  if (!reviews.length) return 0
  return reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
}
