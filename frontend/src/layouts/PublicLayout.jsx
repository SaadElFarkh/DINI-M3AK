import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Avatar, Button } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18nContext'

export default function PublicLayout() {
  const [open, setOpen] = useState(false)
  const { user, homePath } = useAuth()
  const { t, toggle, lang } = useI18n()
  const location = useLocation()

  useEffect(() => {
    setOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname])

  return (
    <div className="public-shell">
      <header className="public-header">
        <div className="container public-header-inner">
          <Logo dark />
          <nav className={`public-nav ${open ? 'open' : ''}`}>
            <NavLink to="/" end>{t('nav.home')}</NavLink>
            <NavLink to="/trajets">{t('nav.trips')}</NavLink>
            <NavLink to="/etablissements">{t('nav.institutions')}</NavLink>
            <NavLink to="/comment-ca-marche">{t('nav.how')}</NavLink>
            <NavLink to="/contact">{t('nav.contact')}</NavLink>
            <div className="public-nav-mobile-actions">
              {user ? (
                <Button to={homePath} variant="primary">{t('nav.dashboard')}</Button>
              ) : (
                <>
                  <Button to="/connexion" variant="light">{t('nav.login')}</Button>
                  <Button to="/inscription" variant="primary">{t('nav.register')}</Button>
                </>
              )}
            </div>
          </nav>
          <div className="public-header-actions">
            <button type="button" className="lang-btn" onClick={toggle} title="Changer de langue">
              {lang === 'fr' ? 'FR | العربية' : 'AR | Français'}
            </button>
            {user ? (
              <Link to={homePath} className="header-account">
                <Avatar user={user} size={34} />
                <span>{user.prenom}</span>
              </Link>
            ) : (
              <>
                <Link to="/connexion" className="header-login">{t('nav.login')}</Link>
                <Button to="/inscription" variant="primary" size="sm">{t('nav.register')}</Button>
              </>
            )}
            <button type="button" className="mobile-toggle" onClick={() => setOpen(!open)} aria-label="Menu">
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>

      <main className="public-main">
        <Outlet />
      </main>

      <footer className="public-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Logo dark />
            <p>{t('footer.tagline')}</p>
          </div>
          <div className="footer-col">
            <h4>{t('footer.platform')}</h4>
            <Link to="/trajets">{t('nav.trips')}</Link>
            <Link to="/etablissements">{t('nav.institutions')}</Link>
            <Link to="/comment-ca-marche">{t('nav.how')}</Link>
            <Link to="/inscription">{t('nav.register')}</Link>
          </div>
          <div className="footer-col">
            <h4>{t('footer.legal')}</h4>
            <Link to="/a-propos">{t('nav.about')}</Link>
            <Link to="/confidentialite">{t('footer.privacy')}</Link>
            <Link to="/conditions">{t('footer.terms')}</Link>
            <Link to="/contact">{t('footer.faq')}</Link>
          </div>
          <div className="footer-col">
            <h4>{t('footer.contact')}</h4>
            <span>contact@dinim3ak.ma</span>
            <span>+212 5 23 00 00 00</span>
            <span>Mohammedia, Maroc</span>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} DINI M3AK. {t('footer.rights')}</span>
        </div>
      </footer>
    </div>
  )
}

export function PageHero({ eyebrow, title, text, children, tone = 'cream' }) {
  return (
    <section className={`page-hero tone-${tone}`}>
      <div className="container">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
        {text ? <p>{text}</p> : null}
        {children}
      </div>
    </section>
  )
}
