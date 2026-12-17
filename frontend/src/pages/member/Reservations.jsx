import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, Ticket } from 'lucide-react'
import {
  Button, EmptyState, PageLoader, Pagination, Tabs,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import ReservationCard from '../../components/ReservationCard'
import ReasonModal from '../../components/ReasonModal'
import ReviewModal from '../../components/ReviewModal'
import ReportModal from '../../components/ReportModal'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'

const TABS = [
  { value: 'ALL', label: 'Toutes' },
  { value: 'PENDING', label: 'En attente' },
  { value: 'UPCOMING', label: 'À venir' },
  { value: 'HISTORY', label: 'Historique' },
]

const ALLOWED = new Set(TABS.map((tab) => tab.value))

export default function Reservations() {
  useDocumentTitle('Mes réservations')
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const statut = ALLOWED.has(searchParams.get('statut')) ? searchParams.get('statut') : 'ALL'
  const page = Math.max(1, Number(searchParams.get('page') || 1))
  const url = `/reservations?statut=${statut}&per_page=10&page=${page}`

  const { data: reservations, meta, loading, error, refetch } = useFetch(url, [url])

  const [cancelTarget, setCancelTarget] = useState(null)
  const [reviewTarget, setReviewTarget] = useState(null)
  const [reportTarget, setReportTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)

  const stats = meta?.stats || {}
  const tabs = useMemo(() => TABS.map((tab) => ({
    ...tab,
    count: tab.value === 'ALL'
      ? stats.total
      : tab.value === 'PENDING'
        ? stats.en_attente
        : tab.value === 'UPCOMING'
          ? stats.a_venir
          : undefined,
  })), [stats.total, stats.en_attente, stats.a_venir])

  const changeTab = (value) => {
    const next = new URLSearchParams()
    if (value !== 'ALL') next.set('statut', value)
    setSearchParams(next)
  }

  const goPage = (value) => {
    const next = new URLSearchParams(searchParams)
    if (value > 1) next.set('page', String(value))
    else next.delete('page')
    setSearchParams(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancel = async (reason) => {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      await api.patch(`/reservations/${cancelTarget.id}/cancel`, { raison: reason || null })
      toast('Votre réservation a été annulée.')
      setCancelTarget(null)
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setCancelling(false)
    }
  }

  const list = reservations || []

  return (
    <>
      <PageHeader
        title="Mes réservations"
        text="Suivez vos demandes, gérez vos annulations et évaluez vos trajets terminés."
        actions={<Button to="/membre/rechercher" icon={Search}>Nouvelle recherche</Button>}
      />

      <div style={{ marginBottom: 18, overflowX: 'auto' }}>
        <Tabs tabs={tabs} active={statut} onChange={changeTab} />
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger vos réservations</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !reservations ? (
        <PageLoader label="Chargement de vos réservations…" />
      ) : list.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={Ticket}
            title={statut === 'ALL' ? 'Aucune réservation pour le moment' : 'Aucune réservation dans cette catégorie'}
            text="Explorez les trajets proposés par les membres de votre établissement et réservez votre place."
            action={<Button to="/membre/rechercher" variant="outline" icon={Search}>Rechercher un trajet</Button>}
          />
        </div>
      ) : (
        <>
          <div className="search-list">
            {list.map((reservation) => (
              <ReservationCard
                key={reservation.id}
                reservation={reservation}
                onCancel={setCancelTarget}
                onReview={setReviewTarget}
                onReport={setReportTarget}
              />
            ))}
          </div>
          <Pagination meta={meta} onPage={goPage} />
        </>
      )}

      <ReasonModal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onSubmit={cancel}
        loading={cancelling}
        title="Annuler cette réservation ?"
        message={cancelTarget ? `${cancelTarget.depart} → ${cancelTarget.destination} · ${cancelTarget.nombre_places} place(s)` : ''}
        label="Motif d’annulation"
        placeholder="Précisez la raison de votre annulation (facultatif)."
        required={false}
        confirmLabel="Annuler la réservation"
      />

      <ReviewModal
        open={!!reviewTarget}
        reservation={reviewTarget}
        onClose={() => setReviewTarget(null)}
        onSubmitted={() => refetch()}
      />

      <ReportModal
        open={!!reportTarget}
        reservationId={reportTarget?.id}
        onClose={() => setReportTarget(null)}
        onSubmitted={() => refetch()}
      />
    </>
  )
}
