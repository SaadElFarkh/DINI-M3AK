import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft, BadgeCheck, CalendarDays, Car, GraduationCap, MapPin, MessageSquare, Star, Users,
} from 'lucide-react'
import { Avatar, Badge, Button, Card, EmptyState, PageLoader, Rating } from '../../components/ui'
import { useFetch } from '../../hooks/useFetch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate, formatShortDate } from '../../utils/format'

export default function DriverProfile() {
  const { id } = useParams()
  const { data, loading, error } = useFetch(`/public/drivers/${id}`, [id])
  useDocumentTitle(data ? `${data.driver.prenom} ${data.driver.nom}` : 'Profil conducteur')

  if (loading) return <PageLoader label="Chargement du profil…" />

  if (error) {
    return (
      <section className="section">
        <div className="container">
          <div className="error-box">
            <strong>Profil introuvable</strong>
            <span>{error.message}</span>
            <Button variant="outline" to="/trajets">Voir les trajets</Button>
          </div>
        </div>
      </section>
    )
  }

  const { driver, reviews = [], rating } = data
  const name = `${driver.prenom} ${driver.nom}`

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 980 }}>
        <Link to="/trajets" className="auth-back" style={{ marginBottom: 18 }}>
          <ArrowLeft size={15} /> Retour aux trajets
        </Link>

        <div className="profile-header">
          <Avatar user={driver} size={84} />
          <div className="profile-id">
            <h1>{name}</h1>
            <p>
              {driver.institution_nom || 'Membre vérifié'}
              {driver.institution_ville ? ` · ${driver.institution_ville}` : ''}
            </p>
            <div className="profile-tags">
              {driver.driver_status === 'VERIFIED' ? (
                <span className="badge badge-lime"><BadgeCheck size={13} /> Conducteur vérifié</span>
              ) : (
                <Badge tone="amber">{driver.driver_status === 'UNDER_REVIEW' ? 'En vérification' : 'Statut à confirmer'}</Badge>
              )}
              {driver.verified_at ? (
                <span className="badge">Membre depuis {formatShortDate(driver.created_at)}</span>
              ) : null}
            </div>
          </div>
          <div className="profile-stats">
            <div>
              <strong>{driver.trajets_termines ?? 0}</strong>
              <span>trajets terminés</span>
            </div>
            <div>
              <strong>{driver.trajets_a_venir ?? 0}</strong>
              <span>à venir</span>
            </div>
            <div>
              <strong>{Number(driver.note_moyenne || 0).toFixed(1)}</strong>
              <span>note moyenne</span>
            </div>
          </div>
        </div>

        <div className="split" style={{ marginTop: 20 }}>
          <div className="stack">
            <Card className="card-pad">
              <div className="row-between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: 20 }}>Avis des passagers</h2>
                <Rating value={rating?.moyenne || 0} count={rating?.total || 0} />
              </div>
              <div className="rating-summary">
                <div className="rating-big">
                  <strong>{Number(rating?.moyenne || 0).toFixed(1)}</strong>
                  <span>{rating?.total || 0} avis</span>
                </div>
                <div className="rating-bars">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = rating?.repartition?.[star] || 0
                    const percent = rating?.total ? Math.round((count / rating.total) * 100) : 0
                    return (
                      <div key={star} className="rating-bar-row">
                        <span>{star} ★</span>
                        <div className="bar-track"><div className="bar-fill" style={{ width: `${percent}%` }} /></div>
                        <span>{count}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </Card>

            {reviews.length === 0 ? (
              <Card className="card-pad">
                <EmptyState
                  icon={MessageSquare}
                  title="Aucun avis pour le moment"
                  text="Les avis apparaissent après les trajets terminés."
                />
              </Card>
            ) : (
              <div className="stack">
                {reviews.map((review) => (
                  <article key={review.id} className="review-card">
                    <div className="review-head">
                      <Avatar
                        user={{ photo: review.auteur_photo, prenom: review.auteur_prenom, nom: review.auteur_nom }}
                        size={38}
                      />
                      <div>
                        <strong>{review.auteur_prenom} {review.auteur_nom}</strong>
                        <span>{formatDate(review.date_evaluation)}</span>
                      </div>
                      <Rating value={review.note} showValue={false} />
                    </div>
                    {review.commentaire ? <p>{review.commentaire}</p> : <p className="muted small">Aucun commentaire.</p>}
                    <span className="review-trip">
                      <MapPin size={12} /> {review.depart} → {review.destination} · {formatShortDate(review.date_depart)}
                    </span>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="stack-sm">
            <Card className="card-pad">
              <h3 style={{ fontSize: 16, marginBottom: 14 }}>En quelques mots</h3>
              <div className="info-grid" style={{ gridTemplateColumns: '1fr' }}>
                <div className="info-row">
                  <span className="info-icon"><GraduationCap size={16} /></span>
                  <span className="info-label">Établissement</span>
                  <span className="info-value">{driver.institution_nom || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-icon"><CalendarDays size={16} /></span>
                  <span className="info-label">Membre depuis</span>
                  <span className="info-value">{formatDate(driver.created_at)}</span>
                </div>
                <div className="info-row">
                  <span className="info-icon"><Car size={16} /></span>
                  <span className="info-label">Trajets terminés</span>
                  <span className="info-value">{driver.trajets_termines ?? 0}</span>
                </div>
                <div className="info-row">
                  <span className="info-icon"><Users size={16} /></span>
                  <span className="info-label">Trajets à venir</span>
                  <span className="info-value">{driver.trajets_a_venir ?? 0}</span>
                </div>
              </div>
            </Card>
            <Card className="card-pad">
              <h3 style={{ fontSize: 16, marginBottom: 8 }}>Voyager avec {driver.prenom}</h3>
              <p className="muted small" style={{ lineHeight: 1.6 }}>
                Les coordonnées personnelles du conducteur sont partagées uniquement après acceptation
                d’une réservation, pour la sécurité de chacun.
              </p>
              <Button to={`/trajets?q=${encodeURIComponent(name)}`} variant="dark" full icon={Star} style={{ marginTop: 14 }}>
                Voir les trajets
              </Button>
            </Card>
          </div>
        </div>
      </div>
    </section>
  )
}
