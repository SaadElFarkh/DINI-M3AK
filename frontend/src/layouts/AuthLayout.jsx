import { Link, Outlet } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Logo } from '../components/Logo'
import { useI18n } from '../context/I18nContext'

// Page d'authentification : panneau sombre à gauche, formulaire à droite
export default function AuthLayout() {
  const { lang, toggle } = useI18n()

  return (
    <div className="auth-shell">
      <aside className="auth-aside">
        <Logo dark />
        <div className="auth-aside-body">
          <h2>Faites route ensemble.<br />Dépensez moins.</h2>
          <p>DINI M3AK relie les membres d’un même établissement pour partager des trajets sûrs, simples et solidaires.</p>
        </div>
        <div className="auth-aside-foot">
          <span>© {new Date().getFullYear()} DINI M3AK</span>
        </div>
      </aside>

      <div className="auth-main">
        <div className="auth-top">
          <Link to="/" className="auth-back"><ArrowLeft size={15} /> Retour à l’accueil</Link>
          <button type="button" className="lang-btn auth-lang" onClick={toggle}>
            {lang === 'fr' ? 'FR | العربية' : 'AR | Français'}
          </button>
        </div>
        <Outlet />
      </div>
    </div>
  )
}
