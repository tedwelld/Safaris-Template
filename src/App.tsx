import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import "./App.css";
import { ClientAccess } from "./components/ClientAccess";
import { TermsPage } from "./pages/TermsPage";
import { AboutPage } from "./pages/AboutPage";
import { BookingPage } from "./pages/BookingPage";
import { ContactPage } from "./pages/ContactPage";
import { FaqPage } from "./pages/FaqPage";
import { HomePage } from "./pages/HomePage";
import { ActivitiesPage } from "./pages/ActivitiesPage";
import { ProductPage } from "./pages/ProductPage";
import { CartPage } from "./pages/CartPage";
import { CheckoutPage, CheckoutReturnPage } from "./pages/CheckoutPage";
import './bokun/bokun.css';
import { HeaderCart } from './bokun/HeaderCart';
import { BookingLookupPage } from './pages/BookingLookupPage';
import { BookingBoundary } from './bokun/BookingBoundary';

const navItems = [
  { label: "Home", to: "/", icon: "pi-home" },
  { label: "Activities", to: "/activities", icon: "pi-compass" },
  { label: "The God Loves You Enterprises way", to: "/about", icon: "pi-users" },
  { label: "Safari essentials", to: "/faq", icon: "pi-question-circle" },
  { label: "Get in touch", to: "/contact", icon: "pi-envelope" },
];
import { supportEmail, poweredByWhatsappUrl } from "./config";


function Brand() {
  return (
    <Link to="/" className="brand" aria-label="God Loves You Enterprises home">
      <img className="brand-logo" src="/images/dove-journeys-transparent.png" alt="God Loves You Enterprises — Your journey changes lives" width="1862" height="845" />
    </Link>
  );
}
function ActivitiesRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const region = params.get('region');
  if (region) {
    if (!params.has('q') && region !== 'All activities') params.set('q', region.startsWith('Victoria') ? 'Victoria Falls' : 'Livingstone');
    params.delete('region');
  }
  const search = params.toString();
  return <Navigate replace to={`/activities${search ? `?${search}` : ''}${location.hash}`} />;
}
function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const fixedHeader = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const header = fixedHeader.current;
    if (!header) return;
    const updateHeight = () => document.documentElement.style.setProperty('--header-height', `${header.getBoundingClientRect().height}px`);
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(header);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--header-height');
    };
  }, []);
  useEffect(() => {
    if (location.hash) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.hash]);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);
  return (
    <div className="page-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <div className="fixed-header" ref={fixedHeader}>
      <div className="utility-bar">
        <span>YOUR JOURNEY CHANGES LIVES</span>
        <div className="utility-links"><Link to="/my-booking">My booking <i className="pi pi-ticket" aria-hidden="true" /></Link>
        <Link to="/contact">
          Talk to a safari specialist <i className="pi pi-arrow-up-right" aria-hidden="true" />
        </Link>
        </div>
      </div>
      <header className="topbar">
        <Brand />
        <nav className="nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === "/"} className="nav-link">
              <i className={`pi ${item.icon}`} aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="header-actions">
        <Link className="primary-btn desktop-cta" to="/booking">
          Plan your safari <i className="pi pi-arrow-up-right" aria-hidden="true" />
        </Link>
        <HeaderCart />
        <button
          className="menu-toggle"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <i className={`pi ${menuOpen ? "pi-times" : "pi-bars"}`} aria-hidden="true" />
        </button>
        </div>
      </header>
      {menuOpen && (
        <nav
          id="mobile-navigation"
          className="mobile-menu"
          aria-label="Mobile navigation"
        >
          {[...navItems, { label: "My booking", to: "/my-booking", icon: "pi-ticket" }, { label: "Plan your safari", to: "/booking", icon: "pi-calendar" }].map(
            (item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setMenuOpen(false)}
              >
                <span className="nav-item-label"><i className={`pi ${item.icon}`} aria-hidden="true" />{item.label}</span>
                <i className="pi pi-arrow-up-right" aria-hidden="true" />
              </NavLink>
            ),
          )}
        </nav>
      )}
      </div>
      <main id="main">
        <BookingBoundary key={location.pathname}><Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/activities" element={<ActivitiesPage />} />
          <Route path="/safaris" element={<ActivitiesRedirect />} />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/experiences" element={<ActivitiesRedirect />} />
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/checkout/return" element={<CheckoutReturnPage />} />
          <Route path="/my-booking" element={<BookingLookupPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route
            path="*"
            element={
              <section className="page-intro">
                <span className="eyebrow">A little off the beaten track</span>
                <h1>Let’s find your way back.</h1>
                <Link className="primary-btn" to="/">
                  Return home <i className="pi pi-arrow-up-right" aria-hidden="true" />
                </Link>
              </section>
            }
          />
        </Routes></BookingBoundary>
      </main>
      <section className="journey-cta">
        <img
          className="cinematic-backdrop"
          src="/images/elephants-golden.jpg"
          alt=""
          loading="lazy"
          decoding="async"
        />
        <div>
          <span className="eyebrow">YOUR NEXT GREAT STORY</span>
          <h2>
            It begins with
            <br />a conversation.
          </h2>
          <p>
            The golden light. The open horizon. Your own unforgettable chapter.
          </p>
        </div>
        <Link className="light-btn" to="/contact">
          Let’s dream it up <i className="pi pi-arrow-up-right" aria-hidden="true" />
        </Link>
      </section>
      <footer className="footer">
        <div className="footer-top">
          <div>
            <Brand />
            <p>
              A little closer to the wild.
              <br />A world away from the everyday.
            </p>
          </div>
          <div>
            <h3>Explore</h3>
            <Link to="/activities">All activities & experiences</Link>
            <Link to="/cart">Your booking selection</Link>
            <Link to="/my-booking">Find my booking & vouchers</Link>
            <Link to="/about">The God Loves You Enterprises way</Link>
            <Link to="/faq">Safari essentials</Link>
          </div>
          <div>
            <h3>Let’s connect</h3>
            {supportEmail && <Link to="/contact#request-form">{supportEmail}</Link>}
            <Link to="/terms">Terms and conditions</Link>
            <Link to="/contact">Speak to a specialist <i className="pi pi-arrow-up-right" aria-hidden="true" /></Link>
            <Link to="/booking">Plan your journey <i className="pi pi-arrow-up-right" aria-hidden="true" /></Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} God Loves You Enterprises. All rights reserved.
          </span>
          {poweredByWhatsappUrl && (
            <a className="powered-by" href={poweredByWhatsappUrl} target="_blank" rel="noreferrer">
              Powered by Axentra Tech Solutions
            </a>
          )}
        </div>
      </footer>
      <ClientAccess />
    </div>
  );
}
export default App;
