import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Clock, CreditCard, Info, MapPin,
  MessageSquare, ShieldCheck, Star, Users, Wallet, XCircle,
} from 'lucide-react'
import {
  Alert, Avatar, Badge, Button, Card, EmptyState, InfoRow, Input, Modal, PageLoader,
  Rating, StatusBadge, Textarea,
} from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useI18n } from '../../context/I18nContext'
import { useFetch } from '../../hooks/useFetch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate, formatDateTime, formatTime, isPastTrip, money } from '../../utils/format'

export default function TripDetail({ embedded = false }) {
  const { id } = useParams()
  const { user } = useAuth()
  const { t, lang } = useI18n()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const endpoint = user ? `/trips/${id}` : `/public/trips/${id}`
  const { data: trip, loading, error, refetch } = useFetch(endpoint, [endpoint, user?.id])
  useDocumentTitle(trip ? `${trip.depart} → ${trip.destination}` : 'Détail du trajet')
  const { data: driverInfo } = useFetch(trip?.conducteur_id ? `/public/drivers/${trip.conducteur_id}` : null, [trip?.conducteur_id])

  const [open, setOpen] = useState(false)
  const [seats, setSeats] = useState(1)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState(null)

  useEffect(() => {
    if (trip) {
      const remaining = Number(trip.places_restantes)
      setSeats((current) => Math.min(Math.max(1, current), Math.max(1, remaining)))
    }
  }, [trip])

  const startBooking = () => {
    if (!user) {
      toast('Connectez-vous pour réserver une place.', 'info')
      navigate('/connexion', { state: { from: location.pathname + location.search } })
      return
    }
    setFormError(null)
    setOpen(true)
  }

  const book = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setFormError(null)
    try {
      const response = await api.post(`/trips/${trip.id}/reservations`, {
        nombre_places: Number(seats),
        message: message.trim() || null,
      })
      setOpen(false)
      setMessage('')
      toast('Votre demande a été envoyée au conducteur.')
      navigate(`/membre/reservations/${response.data.id}`)
    } catch (err) {
      setFormError(err.message)
      toast(err.message, 'error')
      refetch()
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <PageLoader label="Chargement du trajet…" />
  if (error) {
    return (
      <section className="section section-sm">
        <div className="container">
          <div className="error-box">
            <strong>Trajet indisponible</strong>
            <span>{error.message}</span>
            <Button to="/trajets" variant="outline" icon={ArrowLeft}>Retour aux trajets</Button>
          </div>
        </div>
      </section>
    )
  }

  const remaining = Number(trip.places_restantes ?? 0)
  const past = isPastTrip(trip)
  const bookable = (user ? trip.can_reserve : trip.statut === 'SCHEDULED' && !past && remaining > 0) && !trip.my_reservation
  const reservation = trip.my_reservation
  const driver = driverInfo?.driver || {
    prenom: trip.conducteur_prenom,
    nom: trip.conducteur_nom,
    photo: trip.conducteur_photo,
    institution_nom: trip.institution_nom,
  }
  const note = driverInfo?.rating?.moyenne ?? trip.conducteur_note
  const reviews = driverInfo?.reviews || []

  const body = (
    <>
      <div className="breadcrumb">
        <Link to={user ? '/membre/rechercher' : '/trajets'}>Trajets</Link>
        <span>/</span>
        <span>{trip.depart} → {trip.destination}</span>
      </div>

      {reservation ? (
        <Alert
          tone={reservation.statut === 'ACCEPTED' || reservation.statut === 'COMPLETED' ? 'success' : reservation.statut === 'REJECTED' || reservation.statut === 'CANCELLED' ? 'danger' : 'warning'}
          title={`Vous avez une réservation ${String(reservation.statut).toLowerCase()}`}
          icon={reservation.statut === 'ACCEPTED' ? CheckCircle2 : Info}
        >
          Votre demande porte sur {reservation.nombre_places} place{reservation.nombre_places > 1 ? 's' : ''}.{' '}
          <Link to={`/membre/reservations/${reservation.id}`}>Suivre ma réservation</Link>
        </Alert>
      ) : null}

      <div className="detail-layout">
        <div className="detail-main">
          <section className="detail-hero">
            <div className="trip-route">
              <div className="route-point">
                <span className="route-dot start" />
                <div>
                  <span className="route-label">{trip.depart}</span>
                  <small>{trip.adresse_depart || 'Point de départ communiqué après acceptation'}</small>
                </div>
              </div>
              <span className="route-line" />
              <div className="route-point">
                <span className="route-dot end" />
                <div>
                  <span className="route-label">{trip.destination}</span>
                  <small>{trip.adresse_arrivee || 'Point d’arrivée à confirmer'}</small>
                </div>
              </div>
            </div>
            <div className="detail-hero-meta">
              <span><CalendarDays size={15} /> {formatDate(trip.date_depart, lang)}</span>
              <span><Clock size={15} /> Départ {formatTime(trip.heure_depart)}</span>
              {trip.heure_arrivee ? <span><Clock size={15} /> Arrivée {formatTime(trip.heure_arrivee)}</span> : null}
              <span><Users size={15} /> {remaining} place{remaining > 1 ? 's' : ''} restante{remaining > 1 ? 's' : ''}</span>
              <span><Wallet size={15} /> {money(trip.prix)}</span>
            </div>
          </section>

          <Card className="card-pad">
            <h2 className="section-title">À propos de ce trajet</h2>
            <p className="prose" style={{ marginTop: 12 }}>
              {trip.description || 'Le conducteur n’a pas ajouté de description pour ce trajet.'}
            </p>
            <div className="info-grid" style={{ marginTop: 18 }}>
              <InfoRow label="Départ" icon={MapPin}>{trip.adresse_depart || trip.depart}</InfoRow>
              <InfoRow label="Arrivée" icon={MapPin}>{trip.adresse_arrivee || trip.destination}</InfoRow>
              <InfoRow label="Date" icon={CalendarDays}>{formatDate(trip.date_depart, lang)}</InfoRow>
              <InfoRow label="Heure" icon={Clock}>{formatTime(trip.heure_depart)}</InfoRow>
              <InfoRow label="Établissement" icon={ShieldCheck}>{trip.institution_nom}</InfoRow>
              <InfoRow label="Places proposées" icon={Users}>{trip.nombre_places_proposees}</InfoRow>
            </div>
          </Card>

          <Card className="card-pad">
            <h2 className="section-title">Conditions du trajet</h2>
            <p className="prose" style={{ marginTop: 12 }}>
              {trip.conditions || 'Aucune condition particulière n’a été précisée. Respectez les horaires et les règles de courtoisie habituelles.'}
            </p>
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 16 }}>
              <h2 className="section-title">Conducteur</h2>
              <Badge tone="green" dot>Profil vérifié</Badge>
            </div>
            <div className="driver-card">
              <Avatar size={58} user={driver} />
              <div style={{ flex: 1 }}>
                <strong>{driver.prenom} {driver.nom}</strong>
                <span>{driver.institution_nom || trip.institution_nom}</span>
                <div style={{ marginTop: 6 }}>
                  <Rating value={note || 0} count={driverInfo?.rating?.total} />
                </div>
              </div>
              <Link to={`/conducteurs/${trip.conducteur_id}`} className="btn btn-outline btn-sm">
                Voir le profil <ArrowRight size={14} />
              </Link>
            </div>
            <div className="driver-meta">
              <div>
                <strong>{driverInfo?.driver?.trajets_termines ?? '—'}</strong>
                <span>trajets terminés</span>
              </div>
              <div>
                <strong>{driverInfo?.rating?.moyenne ?? '—'}</strong>
                <span>note moyenne</span>
              </div>
              <div>
                <strong>{driverInfo?.rating?.total ?? 0}</strong>
                <span>avis reçus</span>
              </div>
            </div>
            {trip.conducteur_telephone ? (
              <Alert tone="success" title="Contact conducteur" icon={CheckCircle2}>
                {trip.conducteur_telephone}
              </Alert>
            ) : (
              <Alert tone="info" title="Coordonnées protégées" icon={ShieldCheck}>
                Le téléphone et l’immatriculation du conducteur sont communiqués dès que votre réservation est acceptée.
              </Alert>
            )}
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 14 }}>
              <h2 className="section-title">Avis sur le conducteur</h2>
              <EntryLink />
            </div>
            {reviews.length ? (
              <div className="stack-sm">
                {reviews.slice(0, 3).map((review) => (
                  <article key={review.id} className="review-card">
                    <div className="review-head">
                      <Avatar
                        size={36}
                        user={{ photo: review.auteur_photo, prenom: review.auteur_prenom, nom: review.auteur_nom }}
                      />
                      <div>
                        <strong>{review.auteur_prenom} {review.auteur_nom}</strong>
                        <span>{review.depart} → {review.destination}</span>
                      </div>
                      <Rating value={review.note} showValue={false} size={13} />
                    </div>
                    {review.commentaire ? <p>{review.commentaire}</p> : null}
                    <time>{formatDate(review.date_evaluation, lang)}</time>
                  </article>
                ))}
              </div>
            ) : (
              <p className="muted small">Aucun avis publié pour ce conducteur.</p>
            )}
          </Card>
        </div>

        <aside className="detail-side">
          <div className="detail-price-card">
            <span>Prix par place</span>
            <strong>{money(trip.prix)}</strong>
            <span>
              {remaining > 0
                ? `${remaining} place${remaining > 1 ? 's' : ''} disponible${remaining > 1 ? 's' : ''}`
                : 'Complet'}
            </span>
            {bookable ? (
              <Button variant="dark" full icon={ArrowRight} onClick={startBooking}>
                {t('trips.book')}
              </Button>
            ) : reservation ? (
              <Button variant="dark" full to={`/membre/reservations/${reservation.id}`}>
                Suivre ma réservation
              </Button>
            ) : (
              <Button variant="dark" full disabled>
                {remaining <= 0 ? 'Trajet complet' : past ? 'Trajet passé' : 'Réservation indisponible'}
              </Button>
            )}
            <p className="detail-price-note">
              <ShieldCheck size={13} /> Paiement direct au conducteur, aucun frais de plateforme.
            </p>
          </div>

          <Card className="card-pad">
            <h3 className="section-title" style={{ fontSize: 16 }}>Véhicule</h3>
            <div className="vehicle-box" style={{ marginTop: 12 }}>
              <span className="feature-icon" style={{ width: 40, height: 40, marginBottom: 0 }}>
                <CreditCard size={19} />
              </span>
              <div>
                <strong>{trip.marque} {trip.modele}</strong>
                <span>{trip.couleur} · {trip.vehicle_places} places</span>
              </div>
              {trip.matricule ? <span className="vehicle-plate">{trip.matricule}</span> : <span className="vehicle-plate">Masqué</span>}
            </div>
          </Card>

          <Card className="card-pad">
            <h3 className="section-title" style={{ fontSize: 16 }}>Voyager sereinement</h3>
            <ul className="security-list" style={{ marginTop: 14 }}>
              <li><ShieldCheck size={16} /><span>Conducteur et véhicule vérifiés par l’établissement.</span></li>
              <li><CheckCircle2 size={16} /><span>Coordonnées partagées uniquement après acceptation.</span></li>
              <li><MessageSquare size={16} /><span>Un signalement est possible depuis votre réservation.</span></li>
              <li><Star size={16} /><span>Évaluez le trajet une fois terminé.</span></li>
            </ul>
          </Card>

          <Card className="card-pad">
            <h3 className="section-title" style={{ fontSize: 16 }}>Statut du trajet</h3>
            <div className="row-between" style={{ marginTop: 12 }}>
              <StatusBadge status={trip.statut} />
              <span className="muted tiny">Créé le {formatDateTime(trip.created_at, lang)}</span>
            </div>
            {trip.statut === 'CANCELLED' && trip.cancel_reason ? (
              <p className="muted small" style={{ marginTop: 10 }}>Motif : {trip.cancel_reason}</p>
            ) : null}
          </Card>
        </aside>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('trips.reserveTitle')}
        subtitle={t('trips.reserveText')}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
            <Button type="submit" form="booking-form" loading={submitting} icon={ArrowRight}>
              {t('trips.confirm')}
            </Button>
          </>
        )}
      >
        <form id="booking-form" className="stack" onSubmit={book}>
          {formError ? <Alert tone="danger" title="Réservation impossible">{formError}</Alert> : null}
          <div className="booking-summary">
            <div className="row-between"><span>{trip.depart} → {trip.destination}</span><strong>{money(trip.prix)}</strong></div>
            <div className="row-between"><span>{formatDate(trip.date_depart, lang)} · {formatTime(trip.heure_depart)}</span><span>{remaining} place{remaining > 1 ? 's' : ''} restante{remaining > 1 ? 's' : ''}</span></div>
            <div className="row-between"><span>Total estimé</span><strong>{money(Number(trip.prix) * Number(seats))}</strong></div>
          </div>
          <Input
            label={t('trips.seatsCount')}
            name="nombre_places"
            type="number"
            min="1"
            max={remaining}
            value={seats}
            onChange={(event) => setSeats(event.target.value)}
            required
            hint={`Maximum ${remaining} place${remaining > 1 ? 's' : ''} pour ce trajet.`}
          />
          <Textarea
            label={t('trips.message')}
            name="message"
            rows={4}
            maxLength={500}
            placeholder="Précisez un point de rendez-vous, un bagage, etc."
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <Alert tone="info" icon={Info}>
            Votre place n’est confirmée qu’après l’acceptation du conducteur. Vous pouvez annuler tant que le trajet n’est pas parti.
          </Alert>
        </form>
      </Modal>
    </>
  )

  if (embedded) return body

  return (
    <section className="section section-sm">
      <div className="container">{body}</div>
    </section>
  )
}

function EntryLink() {
  return (
    <Link to="/comment-ca-marche" className="link-arrow tiny muted">
      Comment fonctionnent les avis <ArrowRight size={12} />
    </Link>
  )
}
