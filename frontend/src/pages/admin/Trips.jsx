import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays, Clock, Eye, MapPin, Search, Ticket, XCircle,
} from 'lucide-react'
import {
  Button, Card, EmptyState, PageLoader, Pagination, StatusBadge, Tabs,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import ReasonModal from '../../components/ReasonModal'
import InstitutionScopeSelect from '../../components/InstitutionScopeSelect'
import { useFetch, useDebounce } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate, formatTime, money } from '../../utils/format'

const TABS = [
  { value: 'ALL', label: 'Tous' },
  { value: 'SCHEDULED', label: 'Planifiés' },
  { value: 'IN_PROGRESS', label: 'En cours' },
  { value: 'COMPLETED', label: 'Terminés' },
  { value: 'CANCELLED', label: 'Annulés' },
]

export default function AdminTrips() {
  useDocumentTitle('Trajets')
  const { toast } = useToast()
  const [institution, setInstitution] = useState('')
  const [statut, setStatut] = useState('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounce(search, 350)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const url = `/admin/trips?statut=${statut}&q=${encodeURIComponent(q)}${institution ? `&institution_id=${institution}` : ''}&page=${page}&per_page=15`
  const { data, meta, loading, error, refetch } = useFetch(url, [url])
  const trips = Array.isArray(data) ? data : []

  const changeTab = (value) => {
    setStatut(value)
    setPage(1)
  }

  const goPage = (value) => {
    setPage(value)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancel = async (reason) => {
    if (!cancelTarget) return
    setBusyId(cancelTarget.id)
    try {
      await api.patch(`/admin/trips/${cancelTarget.id}/cancel`, { raison: reason })
      toast('Trajet annulé. Les passagers et le conducteur ont été notifiés.')
      setCancelTarget(null)
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Trajets"
        text="Supervisez tous les trajets du périmètre et intervenez en cas de problème."
        actions={<Button to="/admin/reservations" variant="outline" icon={Ticket}>Réservations</Button>}
      />

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Rechercher par ville ou conducteur…"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
          />
        </div>
        <InstitutionScopeSelect value={institution} onChange={(value) => { setInstitution(value); setPage(1); setStatut('ALL') }} />
        <div className="toolbar-spacer" />
        <span className="muted tiny">{meta?.total || 0} trajet(s)</span>
      </div>

      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <Tabs tabs={TABS} active={statut} onChange={changeTab} />
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger les trajets</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement des trajets…" />
      ) : trips.length === 0 ? (
        <Card>
          <EmptyState
            icon={MapPin}
            title="Aucun trajet dans cette catégorie"
            text="Les trajets publiés par les conducteurs apparaîtront ici."
          />
        </Card>
      ) : (
        <>
          <Card>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Trajet</th>
                    <th>Départ</th>
                    <th>Conducteur</th>
                    <th>Places</th>
                    <th>Prix</th>
                    <th>Statut</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {trips.map((trip) => (
                    <tr key={trip.id}>
                      <td>
                        <div className="route-cell">
                          <strong>{trip.depart} → {trip.destination}</strong>
                          <span>{trip.marque} {trip.modele} · {trip.matricule}</span>
                          {trip.institution_nom ? <span className="tiny muted">{trip.institution_nom}</span> : null}
                        </div>
                      </td>
                      <td>
                        <div className="tiny">{formatDate(trip.date_depart)}</div>
                        <div className="tiny muted">
                          <Clock size={11} style={{ verticalAlign: '-1px' }} /> {formatTime(trip.heure_depart)}
                        </div>
                      </td>
                      <td>
                        <div className="tiny">{trip.conducteur_prenom} {trip.conducteur_nom}</div>
                        <div className="tiny muted">{trip.conducteur_telephone || ''}</div>
                      </td>
                      <td className="num">
                        {trip.places_restantes}/{trip.nombre_places_proposees}
                        <div className="tiny muted">{trip.passagers_count || 0} acceptée(s)</div>
                      </td>
                      <td className="num">{money(trip.prix)}</td>
                      <td><StatusBadge status={trip.statut} /></td>
                      <td>
                        <div className="table-actions">
                          <Link to={`/trajets/${trip.id}`} className="tbtn" title="Voir le trajet">
                            <Eye size={14} />
                          </Link>
                          {['SCHEDULED', 'IN_PROGRESS'].includes(trip.statut) ? (
                            <button
                              type="button"
                              className="tbtn danger"
                              onClick={() => setCancelTarget(trip)}
                              disabled={busyId === trip.id}
                              title="Annuler le trajet"
                            >
                              <XCircle size={14} />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Pagination meta={meta} onPage={goPage} />
          <p className="muted tiny" style={{ marginTop: 12 }}>
            <CalendarDays size={12} style={{ verticalAlign: '-2px', marginInlineEnd: 4 }} />
            L’annulation notifie automatiquement le conducteur et tous les passagers concernés.
          </p>
        </>
      )}

      <ReasonModal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onSubmit={cancel}
        loading={busyId === cancelTarget?.id}
        title="Annuler ce trajet ?"
        message={cancelTarget ? `${cancelTarget.depart} → ${cancelTarget.destination} · ${formatDate(cancelTarget.date_depart)} · ${cancelTarget.conducteur_prenom} ${cancelTarget.conducteur_nom}` : ''}
        label="Motif de l’annulation"
        placeholder="Expliquez la raison de l’annulation (5 caractères minimum)."
        confirmLabel="Annuler le trajet"
      />
    </>
  )
}
