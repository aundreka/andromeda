# Andromeda Royalty Cruise

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Visitors exploring Philippine island voyages and reserving a yacht cabin. Administrators manage reservations in the existing dashboard.

## Product Purpose

Present five Philippine voyages, onboard experiences, an interactive 3D yacht, and a four-step cabin reservation flow.

## Capabilities and Constraints

- Existing React, Vite, and Three.js application.
- The landing page, destinations, onboard content, and 3D tour are public. Booking needs no sign-in; saved reservations require a guest or administrator session.
- Sign-in is optional for guests, opens on request, and can be dismissed to continue browsing.
- Signed-in customers use a separate voyage browser and booking workspace. The public marketing page is shown only to signed-out visitors; the customer navigation retains a dedicated yacht tour.
- Customers view saved bookings and receipts without editing or cancelling them. Administrators retain reservation management.
- Booking reveals sailing dates after voyage selection and cabins after date selection. Review includes edit actions; mobile layouts keep the total and next action visible.
- Preserve voyage facts, prices, imagery, booking behavior, guest/admin access, discounts, receipts, and reservation management.
- Preserve the procedural 3D yacht and all its controls, keyboard support, lazy loading, and fallback.
- Interior walkthroughs (cabins, pool deck, dining room, bridge, sky lounge, spa) open from markers on the 3D yacht, in the same viewer. They are illustrative rooms modelled in code.
- Reviews: six shipped reviews plus one guest review per confirmed booking, stored in the browser; administrators can remove guest reviews.
- The guest assistant answers from `src/domain.js` data through `api/chat.js` (Claude Haiku 5.5); it cannot create or change bookings.
- Administrators can edit bookings (repriced), export reservations to CSV, print sailing manifests, moderate and reply to reviews, manage vouchers and sailing dates, and read an activity log. New reviews need approval; closing a sailing date never invalidates existing bookings.
- Sessions and reservations currently live in browser local storage. A server-backed booking and payment service is outside this redesign.
- User requests linting only; browser verification is handed to the user with steps.

## Brand Commitments

- Andromeda Royalty Cruise, Philippine island voyages.
- User explicitly requests removal of student-project branding and a credible cruise-brand presentation.
- Replace the existing visual identity using Impeccable while keeping the content, especially the 3D experience.
- User chose a code-first redesign with a standard, distinctive luxury presentation and motion.
- The hero fills the viewport below the header; the four-column highlights strip is removed at the user's request.

## Evidence on Hand

- `src/domain.js`: five routes, four cabin classes, prices, sailing dates, extras, and discounts.
- `src/Home.jsx`: existing marketing copy, onboard amenities, and experience descriptions.
- Wikimedia Commons imagery and credit links already used by the application.
- `src/yacht.js`: interactive procedural yacht model.

## Product Principles

- Preserve the existing product content and workflows through the redesign.
- Make the 3D yacht a prominent part of exploration.
- Communicate the actual behavior of reservations without inventing operational claims.
- Use the existing stack and assets; introduce no new dependencies for styling.

## Copy

Keep visible copy brief across all pages. Remove repeated introductions and decorative labels while retaining decision-making details, form guidance, errors, consequences, and browser-local demo notices.
