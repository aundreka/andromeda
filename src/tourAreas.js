// Rooms face north (-z) toward the sea. Each view is a standing point `p` [x, z] and a point to `look` at.
export const AREAS = [
  { id: 'interior', cabinId: 'interior', group: 'Cabins', name: 'Interior cabin', views: [
    { id: 'entry', label: 'Entry', p: [0.3, 1.8], look: [0, -1.5] },
    { id: 'bed', label: 'Bedside', p: [1.1, -0.3], look: [-1, -1.6] },
    { id: 'desk', label: 'Desk', p: [-0.4, 0.6], look: [-1.7, 0.9] },
  ] },
  { id: 'ocean', cabinId: 'ocean', group: 'Cabins', name: 'Ocean View cabin', views: [
    { id: 'entry', label: 'Entry', p: [0.6, 2], look: [0, -2.5] },
    { id: 'window', label: 'Window', p: [0.2, -1.5], look: [0, -6] },
    { id: 'bed', label: 'Bedside', p: [0.6, 1.3], look: [-1.5, -0.3] },
  ] },
  { id: 'balcony', cabinId: 'balcony', group: 'Cabins', name: 'Balcony cabin', views: [
    { id: 'entry', label: 'Entry', p: [-0.6, 2.1], look: [-0.6, -4] },
    { id: 'bed', label: 'Bedside', p: [-0.6, 0.2], look: [1.5, -0.2] },
    { id: 'balcony', label: 'Balcony', p: [-0.6, -3.4], look: [-0.6, -10] },
  ] },
  { id: 'suite', cabinId: 'suite', group: 'Cabins', name: 'Royal Suite', views: [
    { id: 'entry', label: 'Entry', p: [0.2, 2.4], look: [-0.5, -4] },
    { id: 'lounge', label: 'Lounge', p: [-1, 0.9], look: [-3, -0.8] },
    { id: 'bed', label: 'Bedroom', p: [0.5, 0.2], look: [3, 0.2] },
    { id: 'balcony', label: 'Balcony', p: [0, -4.2], look: [0, -12] },
  ] },
  { id: 'pool', group: 'Decks', name: 'Pool & sun deck', blurb: 'Pool bar with island views.', views: [
    { id: 'entry', label: 'Deck entrance', p: [4.6, 6.6], look: [0, -2] },
    { id: 'pool', label: 'Poolside', p: [3, -2], look: [-3, -2] },
    { id: 'bar', label: 'Pool bar', p: [0, 4.8], look: [0, 8] },
    { id: 'bow', label: 'Forward rail', p: [0, -8.2], look: [0, -30] },
  ] },
  { id: 'dining', group: 'Decks', name: 'Dining room', blurb: 'Filipino and international menus with fresh island produce.', views: [
    { id: 'entry', label: 'Entrance', p: [0, 4.9], look: [0, -5] },
    { id: 'window', label: 'Window table', p: [-2, 1.7], look: [-8, 1.7] },
    { id: 'centre', label: 'Centre', p: [1.8, 0.5], look: [-2, -2] },
    { id: 'buffet', label: 'Buffet', p: [0, -3.6], look: [0, -6] },
  ] },
  { id: 'bridge', group: 'Decks', name: 'Bridge', blurb: 'Where the captain and officers navigate.', views: [
    { id: 'entry', label: 'Door', p: [0, 1.9], look: [0, -5] },
    { id: 'helm', label: 'Helm', p: [0, -0.1], look: [0, -8] },
    { id: 'chart', label: 'Chart table', p: [-1.4, 1.2], look: [-3, 1.2] },
  ] },
  { id: 'lounge', group: 'Decks', name: 'Sky lounge', blurb: 'Bar and seating on the upper deck.', views: [
    { id: 'entry', label: 'Entrance', p: [1.4, 3.2], look: [-1, -3] },
    { id: 'bar', label: 'Bar', p: [1.6, 0], look: [4, 0] },
    { id: 'window', label: 'Window', p: [0.6, -3], look: [0.6, -10] },
  ] },
  { id: 'spa', group: 'Decks', name: 'Spa', blurb: 'Thermal suite and treatment area.', views: [
    { id: 'entry', label: 'Reception', p: [1, 2.6], look: [-1, -2] },
    { id: 'treatment', label: 'Treatment', p: [1, -0.4], look: [2.4, -1.6] },
    { id: 'pool', label: 'Thermal pool', p: [-0.5, -0.4], look: [-2.4, -1.8] },
  ] },
]

export const getArea = id => AREAS.find(area => area.id === id)
