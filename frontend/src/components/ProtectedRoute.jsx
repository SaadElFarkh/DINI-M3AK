import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { PageLoader } from '../components/ui'

export default function ProtectedRoute({ children, roles = [] }) {
  const { user, loading, hasRole, homePath } = useAuth()
  const location = useLocation()

  if (loading) return <PageLoader label="Vérification de la session…" />
  if (!user) return <Navigate to="/connexion" replace state={{ from: location.pathname + location.search }} />
  if (roles.length && !roles.some((role) => hasRole(role))) {
    return <Navigate to={homePath} replace />
  }
  return children
}
