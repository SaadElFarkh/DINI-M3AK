import { useState } from 'react'
import { CalendarDays, MessageSquareQuote, Star } from 'lucide-react'
import {
  Avatar, Button, Card, EmptyState, PageLoader, Pagination, Rating, StatusBadge,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useFetch } from '../../hooks/useFetch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate } from '../../utils/format'

export default function DriverReviews() {
  useDocumentTitle('Mes évaluations')
  const [page, setPage] = useState(1)
  const { data, meta, loading, error, refetch } = useFetch(`/driver/reviews?page=${page}&per_page=10`, [page])

  const reviews = Array.isArray(data) ? data : []
  const summary = meta?.summary || { total: 0, moyenne: 0, repartition: {} }
  const total = Number(summary.total || 0)

  const goPage = (value) => {
    setPage(value)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      <PageHeader
        title="Mes évaluations"
        text="Les avis laissés par les passagers après leurs trajets avec vous."
        actions={<Button to="/conducteur" variant="outline">Vue d’ensemble</Button>}
      />

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger vos évaluations</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement de vos évaluations…" />
      ) : (
        <>
          <Card className="card-pad" style={{ marginBottom: 18 }}>
            <div className="rating-summary" style={{ gap: 28 }}>
              <div className="rating-big">
                <strong>{Number(summary.moyenne || 0).toFixed(1)}</strong>
                <Rating value={summary.moyenne || 0} showValue={false} size={15} />
                <span>{total} avis au total</span>
              </div>
              <div className="rating-bars" style={{ flex: 1 }}>
                {[5, 4, 3, 2, 1].map((note) => {
                  const count = Number(summary.repartition?.[note] || 0)
                  const percent = total ? (count / total) * 100 : 0
                  return (
                    <div className="rating-bar-row" key={note}>
                      <span>{note}★</span>
                      <span className="bar-track"><span className="bar-fill" style={{ width: `${percent}%` }} /></span>
                      <span>{count}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </Card>

          {reviews.length === 0 ? (
            <Card>
              <EmptyState
                icon={Star}
                title="Aucune évaluation pour le moment"
                text="Les avis apparaîtront ici après vos trajets terminés. Un profil bien noté inspire confiance aux passagers."
                action={<Button to="/conducteur/trajets" variant="outline">Voir mes trajets</Button>}
              />
            </Card>
          ) : (
            <>
              <div className="stack">
                {reviews.map((review) => (
                  <Card className="card-pad" key={review.id}>
                    <div className="review-head">
                      <Avatar
                        size={42}
                        user={{ photo: review.auteur_photo, prenom: review.auteur_prenom, nom: review.auteur_nom }}
                      />
                      <div>
                        <strong>{review.auteur_prenom} {review.auteur_nom}</strong>
                        <span>{review.depart} → {review.destination}</span>
                      </div>
                      <Rating value={review.note} size={14} />
                    </div>
                    <p className="prose" style={{ marginTop: 12, fontSize: 13 }}>
                      {review.commentaire || 'Le passager n’a pas laissé de commentaire.'}
                    </p>
                    <div className="row-between" style={{ marginTop: 12 }}>
                      <span className="review-trip">
                        <CalendarDays size={12} /> Trajet du {formatDate(review.date_depart)}
                      </span>
                      <div className="row" style={{ gap: 8 }}>
                        <span className="muted tiny">{formatDate(review.date_evaluation)}</span>
                        <StatusBadge status={review.statut} />
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
              <Pagination meta={meta} onPage={goPage} />
            </>
          )}
        </>
      )}

      <p className="muted tiny" style={{ marginTop: 18 }}>
        <MessageSquareQuote size={13} style={{ verticalAlign: '-2px', marginInlineEnd: 5 }} />
        Un avis masqué par l’administration n’affecte pas votre note publique.
      </p>
    </>
  )
}
