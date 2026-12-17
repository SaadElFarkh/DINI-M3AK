import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft, CalendarDays, CheckCircle2, Clock, Inbox, MapPin, Users,
} from 'lucide-react'
import {
  Button, Card, EmptyState, PageLoader, StatCard, StatusBadge, Tabs,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import DriverReservationCard from '../../components/DriverReservationCard'
import ReasonModal from '../../components/ReasonModal'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate, formatTime, money } from '../../utils/format'

const TABS = [
  { value: 'ALL', label: 'Toutes' },
  { value: 'PENDING', label: 'En attente' },
  { value: 'ACCEPTED', label: 'Acceptées' },
  { value: 'COMPLETED', label: 'Terminées' },
  { value: 'REFUSED', label: 'Refusées / annulées' },
]

export default function TripReservations() {
  const { id } = useParams()
  useDocumentTitle('Réservations du trajet')
  const { toast } = useToast()
  const { data, loading, error, refetch } = useFetch(`/driver/trips/${id}/reservations`, [id])
  const [tab, setTab] = useState('ALL')
  const [busyId, setBusyId] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)

  const accept = async (reservation) => {
    setBusyId(reservation.id)
    try {
      await api.patch(`/driver/reservations/${reservation.id}/accept`)
      toast('Demande acceptée. Les coordonnées du passager sont désormais visibles.')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const reject = async (reason) => {
    if (!rejectTarget) return
    setBusyId(rejectTarget.id)
    try {
      await api.patch(`/driver/reservations/${rejectTarget.id}/reject`, { raison: reason || null })
      toast('Demande refusée.')
      setRejectTarget(null)
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  if (loading && !data) return <PageLoader label="Chargement des réservations…" />

  if (error) {
    return (
      <>
        <PageHeader title="Réservations du trajet" />
        <div className="error-box">
          <strong>Impossible de charger ce trajet</strong>
          <span>{error.message}</span>
          <Button to="/conducteur/trajets" variant="outline" icon={ArrowLeft}>Retour à mes trajets</Button>
        </div>
      </>
    )
  }

  const trip = data?.trip
  const reservations = data?.reservations || []
  const acceptedSeats = Number(data?.accepted_seats || 0)

  const counts = {
    pending: reservations.filter((r) => r.statut === 'PENDING').length,
    accepted: reservations.filter((r) => r.statut === 'ACCEPTED').length,
    completed: reservations.filter((r) => r.statut === 'COMPLETED').length,
    refused: reservations.filter((r) => ['REJECTED', 'CANCELLED'].includes(r.statut)).length,
  }

  const tabs = TABS.map((item) => ({
    ...item,
    count:
      item.value === 'ALL'
        ? reservations.length
        : item.value === 'PENDING'
          ? counts.pending
          : item.value === 'ACCEPTED'
            ? counts.accepted
            : item.value === 'COMPLETED'
              ? counts.completed
              : counts.refused,
  }))

  const filtered = reservations.filter((reservation) => {
    if (tab === 'ALL') return true
    if (tab === 'REFUSED') return ['REJECTED', 'CANCELLED'].includes(reservation.statut)
    return reservation.statut === tab
  })

  return (
    <>
      <PageHeader
        title={trip ? `${trip.depart} → ${trip.destination}` : 'Réservations du trajet'}
        text={trip ? `${formatDate(trip.date_depart)} à ${formatTime(trip.heure_depart)} · ${trip.marque} ${trip.modele}` : undefined}
        actions={(
          <>
            <Button to="/conducteur/trajets" variant="outline" icon={ArrowLeft}>Mes trajets</Button>
            {trip?.statut === 'SCHEDULED' ? (
              <Button to={`/conducteur/trajets/${trip.id}/modifier`}>Modifier le trajet</Button>
            ) : null}
          </>
        )}
      />

      {trip ? (
        <div className="stat-grid">
          <StatCard label="Places proposées" value={trip.nombre_places_proposees} icon={Users} tone="lime" hint={`${trip.places_restantes} restante(s)`} />
          <StatCard label="Places acceptées" value={acceptedSeats} icon={CheckCircle2} tone="green" hint="Réservations confirmées" />
          <StatCard label="Demandes en attente" value={counts.pending} icon={Inbox} tone="amber" hint="À traiter" />
          <StatCard label="Prix par place" value={money(trip.prix)} icon={MapPin} tone="dark" hint={trip.statut === 'CANCELLED' ? 'Trajet annulé' : 'Participation aux frais'} />
        </div>
      ) : null}

      {trip ? (
        <Card className="card-pad" style={{ marginBottom: 18 }}>
          <div className="row-between">
            <div>
              <h2 className="section-title">Détails du trajet</h2>
              <div className="row-wrap muted small" style={{ marginTop: 8 }}>
                <span><CalendarDays size={13} style={{ verticalAlign: '-2px' }} /> {formatDate(trip.date_depart)}</span>
                <span><Clock size={13} style={{ verticalAlign: '-2px' }} /> {formatTime(trip.heure_depart)}</span>
                <span><MapPin size={13} style={{ verticalAlign: '-2px' }} /> {trip.adresse_depart || trip.depart}</span>
                <span>→ {trip.adresse_arrivee || trip.destination}</span>
              </div>
            </div>
            <StatusBadge status={trip.statut} />
          </div>
          {trip.description ? <p className="prose" style={{ marginTop: 12 }}>{trip.description}</p> : null}
          {trip.cancel_reason ? (
            <div className="res-banner danger" style={{ marginTop: 12 }}>
              <strong>Motif d’annulation : </strong>{trip.cancel_reason}
            </div>
          ) : null}
          {trip.statut === 'SCHEDULED' ? (
            <p className="muted tiny" style={{ marginTop: 12 }}>
              Une fois le trajet terminé, les réservations acceptées deviennent « terminées » et les passagers peuvent
              laisser un avis. <Link to={`/trajets/${trip.id}`}>Voir la page publique</Link>.
            </p>
          ) : null}
        </Card>
      ) : null}

      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Inbox}
            title="Aucune réservation dans cette catégorie"
            text="Les demandes apparaissent ici dès qu’un membre réserve une place sur ce trajet."
            action={<Button to="/conducteur/demandes" variant="outline">Voir toutes mes demandes</Button>}
          />
        </Card>
      ) : (
        <div className="stack">
          {filtered.map((reservation) => (
            <DriverReservationCard
              key={reservation.id}
              reservation={reservation}
              showTrip={false}
              busy={busyId === reservation.id}
              onAccept={accept}
              onReject={setRejectTarget}
            />
          ))}
        </div>
      )}

      <ReasonModal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        onSubmit={reject}
        loading={busyId === rejectTarget?.id}
        title="Refuser cette demande ?"
        message={rejectTarget ? `${rejectTarget.passager_prenom} ${rejectTarget.passager_nom} · ${rejectTarget.nombre_places} place(s)` : ''}
        label="Motif du refus"
        placeholder="Expliquez brièvement votre décision (facultatif)."
        required={false}
        confirmLabel="Refuser la demande"
      />
    </>
  )
}
