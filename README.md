# Andromeda Royalty Cruise

Andromeda is a cruise reservation demo built with React, Vite, and Three.js. Sessions, bookings, and cabin availability are stored or calculated in the current browser, so use made-up passenger details.

Booking needs no sign-in. Guests can optionally sign in with any nonblank name and password to see **My Bookings**. The admin uses `admin` for both fields.

The landing page, voyages, onboard content, 3D tour, and booking wizard are public. Booking actions open the wizard with the selected voyage. Saved reservations, reviews, and the dashboard need a session; visitors can dismiss sign-in with **Continue browsing** or Escape. This is a browser-local gate, not server-verified authentication.

A browser that has never opened the site starts with ten reservations already on the books, so availability and the dashboard have data. **Clear bookings** on the dashboard removes them.

Signed-in customers enter **Browse voyages** without the marketing page. Sailing choices show departure and return dates; cabins appear after choosing a date. Customers can edit voyage and guest details from review, view read-only booking records, and open the separate **Yacht tour**. Mobile checkout keeps the total and next action visible.

The yacht tour is one viewer. Clicking a marker on the yacht, or an area button under it, flies the camera to that part of the vessel and opens its interior walkthrough: the four cabin classes, pool deck, dining room, bridge, sky lounge, and spa. **Back to yacht** returns to the whole vessel. The rooms are illustrative layouts modelled in code.

Guest reviews appear on the public page and under **My Bookings**. Six reviews ship with the site. Signed-in guests can post one review per confirmed booking; administrators can remove guest reviews from the dashboard. Reviews are stored in this browser.

A guest assistant in the bottom-right corner answers questions about voyages, cabins, prices, and a signed-in guest's own bookings. It calls Claude (`claude-haiku-5-5`) through the serverless function in `api/chat.js`, which builds its facts from `src/domain.js`.

The admin dashboard has six tabs:

- **Overview**: totals, a revenue trend and revenue by route for a chosen range of booking dates, plus alerts for upcoming sailings that are at least 80% full, or under 20% full within 30 days of departure.
- **Reservations**: search and filter, edit a booking's date, cabin or guest count (the total is recalculated and its add-ons, PWD discount and voucher are kept), and export the filtered rows to CSV.
- **Sailings**: cabin occupancy and a printable guest manifest per sailing.
- **Reviews**: new guest reviews stay hidden until approved; the admin can reply publicly or remove them.
- **Settings**: add, disable or re-enable voucher codes; add sailing dates or close them to new bookings. Existing bookings on a closed date stay valid.
- **Activity**: a log of bookings, edits, cancellations, deletions, review moderation and settings changes, with who did it.

Guest features added on top of the booking flow:

- **Itinerary and comparison**: a day-by-day timeline per voyage and a side-by-side cabin table.
- **Deck plan**: guests can pick an exact cabin; otherwise the best available is assigned. **See it in 3D** opens that cabin's walkthrough.
- **Payment**: a mock step with GCash, Maya, card, or pay at the pier. Details are checked for format only and no charge is made.
- **Boarding pass**: a QR pass that prints or saves as PDF through the browser's print dialog (the `qrcode` package draws the code).
- **Manage a booking**: signed-in guests can change the sailing date (PHP 1,000 fee, up to 7 days before) or cancel (free 30 days out, then 20%, then 50% in the last week).
- **Reviews**: an optional photo, shrunk in the browser, and ratings by voyage.
- **Assistant bookings**: the assistant can fill in the booking form from a request such as "book Coron for 2 in a Balcony cabin". The guest still reviews and pays.
- **Dark mode**: the moon button in the header.

Staff features:

- **Roles**: `admin` / `admin` is the manager. `frontdesk` / `frontdesk` only sees Reservations, Check-in and Sailings, and cannot delete records.
- **Check-in**: find a booking by reference or name, or scan the boarding pass with the camera where the browser supports it, then mark guests boarded.
- **Occupancy calendar** on the Sailings tab, **pricing rules** (per-sailing adjustment and an early booking discount) on Settings, and **refunds** recorded when a booking is cancelled.

All of this is stored in the browser, like bookings. The assistant is sent the browser's open sailing dates and active vouchers with each question.

## Run locally

Use Node.js 22.12+ or 24.

```sh
npm ci
npm run dev
```

For the assistant, copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY` (local dev also accepts the name `claude_api`). `npm run dev` serves `api/chat.js` itself, so `vercel dev` isn't needed. Without a key the rest of the site works and the assistant reports that it isn't set up.

Run `npm run lint` and `npm test` to check the source. To verify the production build, run `npm run build` followed by `npm run preview` (the preview server doesn't serve the assistant).

## Deploy to Vercel

Import the repository, leave the Root Directory set to the repository root, and deploy with the Vite preset. Vercel runs `npm run build` and serves `dist/`. The homepage is at `/`, and `/index-2.html` redirects there.

Set `ANTHROPIC_API_KEY` under Project Settings → Environment Variables for the assistant; the key stays on the server. The endpoint has only a light per-instance rate limit, so set a spend limit on the key before sharing the site. Photos come from Wikimedia Commons (credited in the footer) and are self-hosted in `public/photos/` as WebP at 480, 800 and 1280 pixels wide, with tiny blurred placeholders in `src/photos.json`, so pages stay light on slow connections. Bodoni Moda and Manrope are self-hosted in `public/fonts/`, with their licenses and source list. The 3D tour loads Three.js on demand and requires WebGL.

## Deploy to GitHub Pages

GitHub Pages only serves static files, so everything works there except the assistant, which needs the Vercel function. Build with the repository name as the base path and publish `dist/` to the `gh-pages` branch:

```sh
VITE_BASE=/andromeda/ npm run build
```

## Design and browser review

The detailed visual system is in [DESIGN.md](DESIGN.md). The redesign keeps the route data, cabin prices, local reservation behavior, and interactive yacht model.

1. Run `npm run dev` and open the local URL printed by Vite.
2. Use a private/incognito window to check the signed-out state. The homepage should open immediately with usable destinations, onboard content, and the 3D tour. There should be no sign-in overlay, reservation form, saved bookings, or dashboard.
3. At desktop width, check that the hero fills the viewport below the header, the four-column highlights strip is absent, and all five voyages, onboard imagery, and the public reservation prompt remain available. Resize the window and repeat at 390px and 320px: navigation and actions should fit, images should stack, and the page should not scroll sideways. On short screens the hero may grow to keep content readable.
4. Select **3D tour**. Drag the yacht, zoom, pause rotation, hide/show labels, reset, and enter/exit fullscreen. Click a marker on the yacht: the camera should fly in and the room should open in the same frame. Focus the canvas and try arrow keys, plus/minus, and 0. On a touch device, test drag and pinch.
5. Select a voyage. The booking wizard should open without asking for sign-in and keep the selected voyage. Choose a sailing using the date cards, check its return date, and select an available cabin. Changing voyages should clear the previous sailing and cabin.
6. Try advancing without a voyage, sailing, cabin, or required guest details. Each error should appear near its control and move focus there. Complete the details, apply a voucher, then use **Edit voyage** and **Edit guest** from review. Verify the total updates and saved inputs remain.
7. At 390px and 320px, check that navigation and the fixed checkout bar fit, all fields can scroll above the bar, and its total includes the port fees. Use keyboard arrows on the sailing radios. With Reduce Motion enabled, booking navigation should avoid smooth scrolling.
8. Complete a booking without signing in. Check the receipt and print preview, then sign in as a guest. **My Bookings** should provide view-only receipt access; **Browse voyages** should return to selection and start fresh after completion. Open **Yacht tour** and check the model's controls.
9. In the tour, switch between all nine areas with the buttons under the viewer and use **Back to yacht**. In a room, drag to look around, and walk using the floor markers and the buttons under the viewer. Focus the canvas and try the arrow keys and number keys. Test fullscreen, and at 390px check that the area list scrolls sideways.
10. As a guest with a confirmed booking, open **My Bookings**, post a review, and confirm it appears there and (after signing out) in **Guest reviews** on the public page. As admin, remove it from the dashboard.
11. Open the assistant, ask a suggested question, and watch the reply stream in. Ask about your booking while signed in as a guest. At 390px the assistant should fill the screen and close with the X; during booking it should sit above the checkout bar.
12. As admin, visit each dashboard tab. On **Overview**, switch the date range and hover the trend bars. On **Reservations**, edit a booking (try a sold-out cabin to see the error), then export CSV and open the file. On **Sailings**, print a manifest. On **Settings**, add a voucher and close a sailing date, then check the booking form as a guest: the closed date is gone and the new code applies. On **Reviews**, approve a pending review and reply, then confirm both appear on the public page. **Activity** should list each of these actions.
13. Sign out and confirm the public page returns. Sign in as `admin` / `admin` and check that dashboard management remains available. Do not cancel or delete existing records unless intended.

Validation is source linting and unit tests only; browser appearance and interactions need the manual review above. Bookings remain local to this browser. A real booking service and payments are separate work.
