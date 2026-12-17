import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays, CheckCircle2, Clock, Edit3, Eye, MapPin, PauseCircle, Play, PlusCircle,
  Search, Ticket, Users, XCircle,
} from 'lucide-react'
import {
  Button, EmptyState, PageLoader, Pagination, StatusBadge, Tabs,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import ReasonModal from '../../components/ReasonModal'
import { useConfirm } from '../../components/ConfirmDialog'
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

export default function DriverTrips() {
  useDocumentTitle('Mes trajets')
  const { toast } = useToast()
  const confirm = useConfirm()

  const [statut, setStatut] = useState('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounce(search, 350)

  const url = `/driver/trips?statut=${statut}&q=${encodeURIComponent(q)}&page=${page}&per_page=10`
  const { data: trips, meta, loading, error, refetch } = useFetch(url, [url])
  const [cancelTarget, setCancelTarget] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const stats = meta?.stats || {}
  const tabs = TABS.map((tab) => ({
    ...tab,
    count: tab.value === 'ALL' ? stats.total : tab.value === 'SCHEDULED' ? stats.planifies : tab.value === 'COMPLETED' ? stats.termines : undefined,
  }))

  const changeTab = (value) => {
    setStatut(value)
    setPage(1)
  }

  const goPage = (value) => {
    setPage(value)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const start = async (trip) => {
    const ok = await confirm({
      title: 'Démarrer ce trajet ?',
      message: `${trip.depart} → ${trip.destination} · ${formatDate(trip.date_depart)} à ${formatTime(trip.heure_depart)}`,
      confirmLabel: 'Démarrer',
    })
    if (!ok) return
    setBusyId(trip.id)
    try {
      await api.patch(`/trips/${trip.id}/start`)
      toast('Trajet démarré. Bonne route !')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const complete = async (trip) => {
    const ok = await confirm({
      title: 'Terminer ce trajet ?',
      message: 'Les réservations acceptées seront marquées comme terminées et les passagers pourront laisser un avis.',
      confirmLabel: 'Terminer le trajet',
    })
    if (!ok) return
    setBusyId(trip.id)
    try {
      await api.patch(`/trips/${trip.id}/complete`)
      toast('Trajet terminé.')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const cancel = async (reason) => {
    if (!cancelTarget) return
    setBusyId(cancelTarget.id)
    try {
      await api.patch(`/trips/${cancelTarget.id}/cancel`, { raison: reason })
      toast('Trajet annulé. Les passagers ont été prévenus.')
      setCancelTarget(null)
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const list = trips || []

  return (
    <>
      <PageHeader
        title="Mes trajets"
        text="Publiez, modifiez et suivez tous vos trajets."
        actions={<Button to="/conducteur/trajets/nouveau" icon={PlusCircle}>Nouveau trajet</Button>}
      />

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Rechercher par ville de départ ou d’arrivée…"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
          />
        </div>
        <div className="toolbar-spacer" />
        <span className="muted tiny">{meta?.total || 0} trajet(s)</span>
      </div>

      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <Tabs tabs={tabs} active={statut} onChange={changeTab} />
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger vos trajets</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !trips ? (
        <PageLoader label="Chargement de vos trajets…" />
      ) : list.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={MapPin}
            title="Aucun trajet dans cette catégorie"
            text="Publiez votre premier trajet pour partager vos places avec les membres de votre établissement."
            action={<Button to="/conducteur/trajets/nouveau" variant="outline" icon={PlusCircle}>Publier un trajet</Button>}
          />
        </div>
      ) : (
        <>
          <div className="panel">
            <div className="panel-body flush">
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Trajet</th>
                      <th>Départ</th>
                      <th>Places</th>
                      <th>Réservations</th>
                      <th>Prix</th>
                      <th>Statut</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((trip) => (
                      <tr key={trip.id}>
                        <td>
                          <div className="route-cell">
                            <strong>{trip.depart} → {trip.destination}</strong>
                            <span>{trip.marque} {trip.modele} · {trip.matricule}</span>
                          </div>
                        </td>
                        <td>
                          <div className="tiny">{formatDate(trip.date_depart)}</div>
                          <div className="tiny muted"><Clock size={11} style={{ verticalAlign: '-1px' }} /> {formatTime(trip.heure_depart)}</div>
                        </td>
                        <td className="num">
                          {trip.places_restantes}/{trip.nombre_places_proposees}
                          <div className="tiny muted">{trip.passagers_count || 0} acceptée(s)</div>
                        </td>
                        <td className="num">
                          {trip.demandes_count || 0}
                          <div className="tiny muted">demandes</div>
                        </td>
                        <td className="num">{money(trip.prix)}</td>
                        <td><StatusBadge status={trip.statut} /></td>
                        <td>
                          <div className="table-actions">
                            <Link to={`/conducteur/trajets/${trip.id}/reservations`} className="tbtn" title="Voir les réservations">
                              <Ticket size={14} /> Réservations
                            </Link>
                            {trip.statut === 'SCHEDULED' ? (
                              <Link to={`/conducteur/trajets/${trip.id}/modifier`} className="tbtn" title="Modifier">
                                <Edit3 size={14} />
                              </Link>
                            ) : null}
                            {trip.statut === 'SCHEDULED' ? (
                              <button type="button" className="tbtn success" onClick={() => start(trip)} disabled={busyId === trip.id} title="Démarrer">
                                <Play size={14} />
                              </button>
                            ) : null}
                            {['SCHEDULED', 'IN_PROGRESS'].includes(trip.statut) ? (
                              <>
                                <button type="button" className="tbtn" onClick={() => complete(trip)} disabled={busyId === trip.id} title="Terminer">
                                  <CheckCircle2 size={14} />
                                </button>
                                <button type="button" className="tbtn danger" onClick={() => setCancelTarget(trip)} disabled={busyId === trip.id} title="Annuler">
                                  <XCircle size={14} />
                                </button>
                              </>
                            ) : null}
                            <Link to={`/trajets/${trip.id}`} className="tbtn" title="Voir la page publique">
                              <Eye size={14} />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <Pagination meta={meta} onPage={goPage} />
        </>
      )}

      <ReasonModal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onSubmit={cancel}
        loading={busyId === cancelTarget?.id}
        title="Annuler ce trajet ?"
        message={cancelTarget ? `${cancelTarget.depart} → ${cancelTarget.destination} · ${formatDate(cancelTarget.date_depart)}. Les passagers seront notifiés et remboursés selon les modalités convenues.` : ''}
        label="Motif d’annulation"
        placeholder="Précisez la raison de l’annulation (5 caractères minimum)."
        confirmLabel="Annuler le trajet"
      />
    </>
  )
}
