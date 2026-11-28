import { CABINS, COMMONS_PAGE, fmt, PHOTOS, ROUTES } from './domain.js'
import { HERO_BACKGROUND, Icon, Photo } from './ui.jsx'
import { ReviewList } from './Reviews.jsx'
import Tour from './Walkthrough.jsx'

const EXPERIENCES = [
  { photo: PHOTOS.pool, title: 'Pool & sun deck', text: 'Pool bar with island views.' },
  { photo: PHOTOS.dining, title: 'Dining', text: 'Filipino and international menus with fresh island produce.' },
  { photo: PHOTOS.excursion, title: 'Island excursions', text: 'Twin lagoons and coral gardens with local guides.' },
]

function Destinations({ onChooseRoute }) {
  return (
    <div className="dest-grid" id="destGrid">
      {ROUTES.map((route, i) => (
        <button key={route.id} type="button" className="dest reveal"
          style={{ '--i': i % 3, '--c1': route.colors[0], '--c2': route.colors[1] }}
          data-dest={route.id} aria-label={`Book ${route.name}, ${route.nights} nights`}
          onClick={() => onChooseRoute(route.id)}>
          <span className="dest-media"><Photo file={route.photo} width={i === 0 ? 1200 : 800} /></span>
          <span className="dest-info">
            <span className="dest-meta"><span className="region">{route.region}</span><span>{route.nights} nights at sea</span></span>
            <span className="dest-name">{route.name}</span>
            <span className="dest-description">{route.desc}</span>
            <span className="dest-bottom">
              <span className="dest-price"><small>From </small><strong>{fmt(CABINS[0].rate * route.nights).replace('.00', '')}</strong></span>
              <span className="go">Book this voyage <Icon name="arrow-right" /></span>
            </span>
          </span>
        </button>
      ))}
    </div>
  )
}

function Experiences() {
  return (
    <div className="exp-grid" id="expGrid">
      {EXPERIENCES.map((experience, i) => (
        <article key={experience.title} className="exp reveal" style={{ '--i': i }}>
          <div className="ph"><Photo file={experience.photo} width={800} alt={experience.title} /></div>
          <div className="txt"><h3>{experience.title}</h3><p>{experience.text}</p></div>
        </article>
      ))}
    </div>
  )
}

export function YachtTour({ goToSection }) {
  return (
      <section className="tour-section" id="yacht3d">
        <div className="section tour-inner">
          <div className="section-head reveal">
            <h2>The Andromeda in 3D</h2>
          </div>
          <Tour />
          <div className="vessel-rail"><p>Boutique yacht · 96 guests</p><a href="#booking" onClick={goToSection} className="text-link">Book a cabin <Icon name="arrow-right" /></a></div>
        </div>
      </section>
  )
}

export function Home({ visible, goToSection, onChooseRoute, reviews }) {
  return (
    <div id="view-home" className={visible ? '' : 'hidden'}>
      <section className="hero-full" id="home" aria-label="Welcome">
        <div className="hero-content">
          <h2>Sail the<br />Philippine seas.</h2>
          <p>Palawan, the Visayas, and Boracay aboard the Andromeda.</p>
          <div className="hero-cta">
            <a href="#booking" onClick={goToSection} className="btn">Book a voyage <Icon name="arrow-right" /></a>
            <a href="#yacht3d" onClick={goToSection} className="text-link"><Icon name="box" /> 3D tour</a>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-bg" id="heroBg" style={{ backgroundImage: HERO_BACKGROUND }} role="img" aria-label="Luxury yacht at sea"></div>
          <div className="hero-overlay"></div>
        </div>
      </section>
      <section className="section" id="destinations">
        <div className="section-head reveal">
          <h2>Choose your voyage</h2>
        </div>
        <Destinations onChooseRoute={onChooseRoute} />
      </section>

      <YachtTour goToSection={goToSection} />

      <section className="section" id="onboard">
        <div className="onboard">
          <div className="onboard-media reveal from-left">
            <Photo id="yachtImg" file={PHOTOS.yacht} width={1200} alt="Andromeda Royalty Cruise luxury yacht" />
            <div className="media-tag"><strong>The Andromeda</strong></div>
          </div>
          <div className="onboard-text reveal from-right">
            <h2>Life onboard</h2>
            <p>Full board, butler-style service, and evening entertainment on every voyage.</p>
          </div>
        </div>
        <Experiences />
      </section>

      <section className="section" id="reviews">
        <div className="section-head reveal">
          <h2>Guest reviews</h2>
        </div>
        <ReviewList reviews={reviews} />
      </section>

    </div>
  )
}

const credits = [...new Set([
  ...Object.values(PHOTOS),
  ...ROUTES.map(route => route.photo),
  ...CABINS.map(cabin => cabin.photo),
])]

const HOME_PORTS = [...new Set(ROUTES.map(route => route.ports[0]))]

export function Footer({ session, goToSection, onChooseRoute, onNavigate }) {
  const admin = session?.role === 'admin'
  return (
    <footer className="site-foot">
      <div className="foot-top">
        <div className="foot-about">
          <div className="footer-brand"><Icon name="brand" /><span>Andromeda</span><small>Royalty Cruise</small></div>
          <p>Boutique island voyages through Palawan, the Visayas, and Boracay.</p>
          <p className="foot-ports"><Icon name="anchor" /> Sailing from {HOME_PORTS.join(', ')}</p>
        </div>
        <nav className="foot-col" aria-label="Voyages">
          <h3>Voyages</h3>
          <ul>{ROUTES.map(route => (
            <li key={route.id}><button type="button" onClick={() => onChooseRoute(route.id)}>{route.name}<small>{route.nights} nights</small></button></li>
          ))}</ul>
        </nav>
        <nav className="foot-col" aria-label="Explore">
          <h3>Explore</h3>
          {session ? <ul>
            <li><button type="button" onClick={() => onNavigate('tour')}>Yacht tour</button></li>
            <li><button type="button" onClick={() => onNavigate(admin ? 'admin' : 'bookings')}>{admin ? 'Dashboard' : 'My Bookings'}</button></li>
          </ul> : <ul>
            <li><a href="#destinations" onClick={goToSection}>Destinations</a></li>
            <li><a href="#yacht3d" onClick={goToSection}>3D yacht tour</a></li>
            <li><a href="#onboard" onClick={goToSection}>Life onboard</a></li>
            <li><a href="#reviews" onClick={goToSection}>Guest reviews</a></li>
          </ul>}
        </nav>
        <div className="foot-col foot-book">
          <h3>Ready to sail?</h3>
          <p>Cabins from {fmt(CABINS[0].rate).replace('.00', '')} per guest, per night. Full board included.</p>
          <a href="#booking" onClick={goToSection} className="btn btn-sm">Book a voyage <Icon name="arrow-right" /></a>
        </div>
      </div>
      <div className="foot-bottom">
        <p>© 2026 Andromeda Royalty Cruise</p>
        <details className="credits">
          <summary>Photos: Wikimedia Commons · Creative Commons</summary>
          <ul id="creditList">{credits.map(file => (
            <li key={file}><a href={COMMONS_PAGE(file)} target="_blank" rel="noopener">{file.replace(/\.(jpe?g|png)$/i, '')}</a></li>
          ))}</ul>
        </details>
      </div>
    </footer>
  )
}
