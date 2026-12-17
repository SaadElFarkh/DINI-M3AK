import { Link } from 'react-router-dom'
import { Compass, Home, Search } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

export default function NotFound() {
  useDocumentTitle('Page introuvable')
  const { user, homePath } = useAuth()
  return (
    <section className="notfound">
      <strong>4<span>0</span>4</strong>
      <h1>Cette page a pris un autre chemin</h1>
      <p>
        La page demandée n’existe pas ou a été déplacée. Revenez à l’accueil ou explorez les trajets
        disponibles près de votre campus.
      </p>
      <div className="row row-wrap">
        <Link to="/" className="btn btn-dark"><Home size={17} /><span>Accueil</span></Link>
        <Link to="/trajets" className="btn btn-outline"><Search size={17} /><span>Voir les trajets</span></Link>
        {user ? (
          <Link to={homePath} className="btn btn-ghost"><Compass size={17} /><span>Mon espace</span></Link>
        ) : (
          <Link to="/connexion" className="btn btn-ghost"><Compass size={17} /><span>Se connecter</span></Link>
        )}
      </div>
    </section>
  )
}
