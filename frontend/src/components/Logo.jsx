import { Link } from 'react-router-dom'
import { useSettings } from '../context/SettingsContext'

// Logo = juste le nom de la plateforme (réglable dans les paramètres du super administrateur)
export function Logo({ dark = false, small = false, to = '/' }) {
  const settings = useSettings()
  const name = settings?.platform_name || 'DINI M3AK'

  let className = 'logo'
  if (dark) className += ' logo-dark'
  if (small) className += ' logo-sm'

  return (
    <Link to={to} className={className} aria-label={`${name} — accueil`}>
      <span className="logo-word">{name}</span>
    </Link>
  )
}
