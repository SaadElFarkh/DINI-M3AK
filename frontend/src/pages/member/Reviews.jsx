import { useState } from 'react'
import { CalendarDays, MapPin, Star, Ticket } from 'lucide-react'
import {
  Avatar, Button, Card, EmptyState, PageLoader, Rating,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import ReviewModal from '../../components/ReviewModal'
import { useFetch } from '../../hooks/useFetch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate } from '../../utils/format'

export default function Reviews() {
  useDocumentTitle('Mes évaluations')
  const [target, setTarget] = useState(null)

  const { data: pending, loading: pendingLoading, refetch: refetchPending } = useFetch('/reservations/to-review')
  const { data: completed, loading: completedLoading, refetch: refetchCompleted } = useFetch('/reservations?statut=COMPLETED&per_page=50')

  const toReview = Array.isArray(pending) ? pending : []
  const reviewed = (Array.isArray(completed) ? completed : []).filter((reservation) => reservation.review_id)

  return (
    <>
      <PageHeader
        title="Mes évaluations"
        text="Évaluez les conducteurs après vos trajets et retrouvez les avis que vous avez publiés."
      />

      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        <div className="stat-card">
          <span className="stat-icon tone-amber"><Star size={20} /></span>
          <div className="stat-body">
            <span className="stat-label">Trajets à évaluer</span>
            <strong className="stat-value">{toReview.length}</strong>
            <span className="stat-hint">Après un trajet terminé</span>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon tone-green"><Star size={20} /></span>
          <div className="stat-body">
            <span className="stat-label">Avis publiés</span>
            <strong className="stat-value">{reviewed.length}</strong>
            <span className="stat-hint">Merci pour votre contribution</span>
          </div>
        </div>
      </div>

      <div className="split" style={{ marginTop: 22 }}>
        <Card className="card-pad">
          <div className="row-between" style={{ marginBottom: 14 }}>
            <div>
              <h2 className="section-title">En attente d’évaluation</h2>
              <p className="muted small">Votre avis aide les autres membres à voyager en confiance.</p>
            </div>
            <Star size={20} className="muted" />
          </div>

          {pendingLoading ? (
            <PageLoader label="Chargement…" />
          ) : toReview.length === 0 ? (
            <EmptyState
              icon={Star}
              title="Aucun trajet à évaluer"
              text="Les trajets terminés apparaîtront ici pour que vous puissiez partager votre expérience."
              action={<Button to="/membre/reservations?statut=HISTORY" variant="outline" icon={Ticket}>Voir mon historique</Button>}
            />
          ) : (
            <div className="search-list">
              {toReview.map((reservation) => (
                <article key={reservation.id} className="res-card">
                  <div className="res-top">
                    <div>
                      <div className="res-route">
                        <MapPin size={16} />
                        <span>{reservation.depart}</span>
                        <span style={{ color: 'var(--muted-2)' }}>→</span>
                        <span>{reservation.destination}</span>
                      </div>
                      <div className="res-meta" style={{ marginTop: 7 }}>
                        <span><CalendarDays size={13} /> {formatDate(reservation.date_depart)}</span>
                        <span>
                          <Avatar
                            size={20}
                            user={{
                              photo: reservation.conducteur_photo,
                              prenom: reservation.conducteur_prenom,
                              nom: reservation.conducteur_nom,
                            }}
                          />{' '}
                          {reservation.conducteur_prenom} {reservation.conducteur_nom}
                        </span>
                      </div>
                    </div>
                    <Button size="sm" icon={Star} onClick={() => setTarget(reservation)}>Évaluer</Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Card>

        <Card className="card-pad">
          <div className="row-between" style={{ marginBottom: 14 }}>
            <div>
              <h2 className="section-title">Avis déjà publiés</h2>
              <p className="muted small">Vos évaluations restent visibles sur le profil des conducteurs.</p>
            </div>
            <Star size={20} className="muted" />
          </div>

          {completedLoading ? (
            <PageLoader label="Chargement…" />
          ) : reviewed.length === 0 ? (
            <p className="muted small">Vous n’avez pas encore publié d’évaluation.</p>
          ) : (
            <div className="stack-sm">
              {reviewed.map((reservation) => (
                <div key={reservation.id} className="review-card">
                  <div className="review-head">
                    <Avatar
                      size={36}
                      user={{
                        photo: reservation.conducteur_photo,
                        prenom: reservation.conducteur_prenom,
                        nom: reservation.conducteur_nom,
                      }}
                    />
                    <div>
                      <strong>{reservation.conducteur_prenom} {reservation.conducteur_nom}</strong>
                      <span>{reservation.depart} → {reservation.destination}</span>
                    </div>
                    <Rating value={reservation.review_note || 0} showValue={false} size={13} />
                  </div>
                  <div className="row-between">
                    <span className="review-trip"><CalendarDays size={12} /> {formatDate(reservation.date_depart)}</span>
                    <span className="badge badge-green">Publié</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <ReviewModal
        open={!!target}
        reservation={target}
        onClose={() => setTarget(null)}
        onSubmitted={() => {
          refetchPending()
          refetchCompleted()
        }}
      />
    </>
  )
}
