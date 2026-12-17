import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BadgeCheck, CalendarDays, Car, CheckCircle2, Clock3, Inbox, MapPin,
  PlusCircle, Star, Users, Wallet, XCircle,
} from 'lucide-react'
import {
  Alert, Badge, Button, EmptyState, PageLoader, Rating, StatCard, StatusBadge,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import DriverReservationCard from '../../components/DriverReservationCard'
import ReasonModal from '../../components/ReasonModal'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate, formatDateTime, formatTime, money } from '../../utils/format'

export default function DriverDashboard() {
  useDocumentTitle('Espace conducteur')
  const { toast } = useToast()
  const { data, loading, error, refetch } = useFetch('/driver/dashboard')
  const [busyId, setBusyId] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)

  const accept = async (reservation) => {
    setBusyId(reservation.id)
    try {
      await api.patch(`/driver/reservations/${reservation.id}/accept`)
      toast('Demande acceptée. Le passager peut voir vos coordonnées.')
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

  if (loading && !data) return <PageLoader label="Chargement de votre espace conducteur…" />

  if (error) {
    return (
      <>
        <PageHeader title="Espace conducteur" />
        <div className="error-box">
          <strong>Espace conducteur indisponible</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      </>
    )
  }

  if (!data?.is_driver) {
    return (
      <>
        <PageHeader title="Devenir conducteur" text="Publiez vos trajets et partagez vos places avec votre campus." />
        <Alert tone="warning" title="Statut conducteur requis" icon={Car}>
          Votre compte n’a pas encore le statut conducteur. Déposez une demande depuis votre espace membre&nbsp;:
          {' '}<Link to="/membre/devenir-conducteur">devenir conducteur</Link>.
        </Alert>
      </>
    )
  }

  const stats = data.stats || {}
  const rating = data.rating || { total: 0, moyenne: 0, repartition: {} }
  const pending = data.pending || []
  const upcoming = data.upcoming_trips || []
  const reviews = data.recent_reviews || []
  const vehicles = data.vehicles || []
  const verifiedVehicles = vehicles.filter((vehicle) => vehicle.actif && vehicle.statut_verification === 'VERIFIED')

  return (
    <>
      <PageHeader
        title="Vue d’ensemble"
        text="Gérez vos trajets, vos demandes et vos véhicules en un seul endroit."
        actions={(
          <>
            <Button to="/conducteur/trajets/nouveau" icon={PlusCircle}>Nouveau trajet</Button>
            <Button to="/conducteur/demandes" variant="outline" icon={Inbox}>
              Demandes {data.pending_count ? `(${data.pending_count})` : ''}
            </Button>
          </>
        )}
      />

      {!data.verified ? (
        <Alert tone="warning" title="Profil conducteur en attente de vérification" icon={Clock3}>
          Votre établissement doit vérifier votre profil avant que vous puissiez publier des trajets.
        </Alert>
      ) : null}

      {!verifiedVehicles.length ? (
        <Alert tone="info" title="Aucun véhicule vérifié" icon={Car}>
          Ajoutez un véhicule et faites-le vérifier par votre établissement pour publier votre premier trajet.
          {' '}<Link to="/conducteur/vehicules">Gérer mes véhicules</Link>.
        </Alert>
      ) : null}

      <div className="stat-grid">
        <StatCard label="Trajets publiés" value={stats.total || 0} icon={MapPin} tone="lime" hint={`${stats.planifies || 0} planifié(s)`} to="/conducteur/trajets" />
        <StatCard label="Demandes en attente" value={stats.demandes || 0} icon={Inbox} tone="amber" hint="À traiter" to="/conducteur/demandes" />
        <StatCard label="Passagers transportés" value={stats.passagers || 0} icon={Users} tone="blue" hint="Places acceptées" />
        <StatCard label="Note moyenne" value={Number(stats.note || 0).toFixed(1)} icon={Star} tone="dark" hint={`${rating.total || 0} avis`} to="/conducteur/avis" />
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Demandes à traiter</h2>
                <p>Acceptez ou refusez les demandes de réservation en attente.</p>
              </div>
              <Link to="/conducteur/demandes">Tout voir <ArrowRight size={13} /></Link>
            </div>
            <div className="panel-body">
              {pending.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="Aucune demande en attente"
                  text="Les nouvelles demandes apparaîtront ici dès qu’un membre réservera une place."
                />
              ) : (
                <div className="stack">
                  {pending.map((reservation) => (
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
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Prochains trajets</h2>
                <p>Vos départs planifiés à venir.</p>
              </div>
              <Link to="/conducteur/trajets">Tous mes trajets <ArrowRight size={13} /></Link>
            </div>
            <div className="panel-body flush">
              {upcoming.length === 0 ? (
                <div className="table-empty">Aucun trajet planifié pour le moment.</div>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>Trajet</th>
                      <th>Départ</th>
                      <th>Places</th>
                      <th>Demandes</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {upcoming.map((trip) => (
                      <tr key={trip.id}>
                        <td>
                          <div className="route-cell">
                            <strong>{trip.depart} → {trip.destination}</strong>
                            <span>{trip.marque} {trip.modele} · {trip.matricule}</span>
                          </div>
                        </td>
                        <td>
                          <div className="tiny">{formatDate(trip.date_depart)}</div>
                          <div className="tiny muted">{formatTime(trip.heure_depart)}</div>
                        </td>
                        <td className="num">{trip.places_restantes}/{trip.nombre_places_proposees}</td>
                        <td className="num">{trip.demandes_count || 0}</td>
                        <td>
                          <div className="table-actions">
                            <Link className="tbtn" to={`/conducteur/trajets/${trip.id}/reservations`}>Réservations</Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>

        <div className="dash-col">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Votre réputation</h2>
                <p>Les avis laissés par vos passagers.</p>
              </div>
              <Link to="/conducteur/avis">Détails</Link>
            </div>
            <div className="panel-body">
              <div className="rating-summary" style={{ gap: 18 }}>
                <div className="rating-big">
                  <strong>{Number(rating.moyenne || 0).toFixed(1)}</strong>
                  <Rating value={rating.moyenne || 0} showValue={false} size={13} />
                  <span>{rating.total || 0} avis</span>
                </div>
                <div className="rating-bars">
                  {[5, 4, 3, 2, 1].map((note) => {
                    const count = Number(rating.repartition?.[note] || 0)
                    const percent = rating.total ? (count / rating.total) * 100 : 0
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
              {reviews.length ? (
                <div className="stack-sm" style={{ marginTop: 20 }}>
                  {reviews.slice(0, 2).map((review) => (
                    <div key={review.id} className="notif-mini-item">
                      <div>
                        <strong>{review.auteur_prenom} {review.auteur_nom}</strong>
                        <p>{review.commentaire || 'Aucun commentaire.'}</p>
                        <time>{formatDate(review.date_evaluation)}</time>
                      </div>
                      <Rating value={review.note} showValue={false} size={11} />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Actions rapides</h2>
                <p>Les raccourcis utiles au quotidien.</p>
              </div>
            </div>
            <div className="panel-body">
              <div className="quick-actions">
                <Link to="/conducteur/trajets/nouveau" className="quick-action primary"><PlusCircle size={18} /><span>Publier un trajet</span></Link>
                <Link to="/conducteur/vehicules" className="quick-action"><Car size={18} /><span>Mes véhicules</span></Link>
                <Link to="/conducteur/demandes" className="quick-action"><Inbox size={18} /><span>Demandes</span></Link>
                <Link to="/membre" className="quick-action"><Users size={18} /><span>Espace passager</span></Link>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Mes véhicules</h2>
                <p>{verifiedVehicles.length} vérifié(s) · {vehicles.length} au total</p>
              </div>
              <Link to="/conducteur/vehicules">Gérer</Link>
            </div>
            <div className="panel-body">
              {vehicles.length === 0 ? (
                <span className="muted small">Aucun véhicule enregistré.</span>
              ) : (
                <div className="detail-list">
                  {vehicles.slice(0, 3).map((vehicle) => (
                    <div className="detail-list-item" key={vehicle.id}>
                      <span className="timeline-icon"><Car size={15} /></span>
                      <div>
                        <strong>{vehicle.marque} {vehicle.modele}</strong>
                        <span>{vehicle.matricule} · {vehicle.nombre_places} places</span>
                      </div>
                      <StatusBadge status={vehicle.statut_verification} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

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
