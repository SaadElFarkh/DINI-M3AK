import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Inbox, Search } from 'lucide-react'
import {
  Button, Card, EmptyState, PageLoader,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import DriverReservationCard from '../../components/DriverReservationCard'
import ReasonModal from '../../components/ReasonModal'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'

export default function DriverRequests() {
  useDocumentTitle('Demandes de réservation')
  const { toast } = useToast()
  const { data, loading, error, refetch } = useFetch('/driver/requests')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)

  const requests = Array.isArray(data) ? data : []

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return requests
    return requests.filter((reservation) => (
      `${reservation.passager_prenom} ${reservation.passager_nom} ${reservation.depart} ${reservation.destination}`
        .toLowerCase()
        .includes(q)
    ))
  }, [requests, search])

  const accept = async (reservation) => {
    setBusyId(reservation.id)
    try {
      await api.patch(`/driver/reservations/${reservation.id}/accept`)
      toast('Demande acceptée. Les coordonnées sont partagées avec le passager.')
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

  return (
    <>
      <PageHeader
        title="Demandes de réservation"
        text="Acceptez ou refusez les demandes reçues sur vos trajets planifiés."
        actions={<Button to="/conducteur/trajets" variant="outline" icon={Inbox}>Mes trajets</Button>}
      />

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger les demandes</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement des demandes…" />
      ) : requests.length === 0 ? (
        <Card>
          <EmptyState
            icon={CheckCircle2}
            title="Aucune demande en attente"
            text="Vous avez traité toutes les demandes. Les nouvelles réservations apparaîtront ici."
            action={<Button to="/conducteur/trajets" variant="outline">Voir mes trajets</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="toolbar">
            <div className="toolbar-search">
              <Search size={16} />
              <input
                className="input"
                placeholder="Rechercher un passager ou un trajet…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="toolbar-spacer" />
            <span className="muted tiny">{filtered.length} demande(s) en attente</span>
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState
                icon={Search}
                title="Aucun résultat"
                text="Aucune demande ne correspond à votre recherche."
                action={<Button variant="outline" onClick={() => setSearch('')}>Effacer la recherche</Button>}
              />
            </Card>
          ) : (
            <div className="stack">
              {filtered.map((reservation) => (
                <DriverReservationCard
                  key={reservation.id}
                  reservation={reservation}
                  busy={busyId === reservation.id}
                  onAccept={accept}
                  onReject={setRejectTarget}
                />
              ))}
            </div>
          )}

          <p className="muted tiny" style={{ marginTop: 16 }}>
            Astuce : consultez <Link to="/conducteur/trajets">vos trajets</Link> pour gérer les réservations déjà
            acceptées et suivre les places disponibles.
          </p>
        </>
      )}

      <ReasonModal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        onSubmit={reject}
        loading={busyId === rejectTarget?.id}
        title="Refuser cette demande ?"
        message={rejectTarget ? `${rejectTarget.passager_prenom} ${rejectTarget.passager_nom} · ${rejectTarget.depart} → ${rejectTarget.destination}` : ''}
        label="Motif du refus"
        placeholder="Expliquez brièvement votre décision (facultatif)."
        required={false}
        confirmLabel="Refuser la demande"
      />
    </>
  )
}
