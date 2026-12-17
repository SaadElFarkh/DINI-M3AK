import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, Bell, CalendarCheck2, Car, CheckCircle2, Clock3, MessageSquareWarning,
  Search, Star, Ticket, UserRound,
} from 'lucide-react'
import {
  Alert, Avatar, Button, EmptyState, PageLoader, Rating, StatCard,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { ReservationMini } from '../../components/ReservationCard'
import ReviewModal from '../../components/ReviewModal'
import { useFetch } from '../../hooks/useFetch'
import { useAuth } from '../../context/AuthContext'
import { useI18n } from '../../context/I18nContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate, relativeTime } from '../../utils/format'

const NOTIF_ICONS = {
  RESERVATION_NEW: Ticket,
  RESERVATION_ACCEPTED: CheckCircle2,
  RESERVATION_REJECTED: MessageSquareWarning,
  RESERVATION_CANCELLED: MessageSquareWarning,
  REVIEW_RECEIVED: Star,
  TRIP_REMINDER: Clock3,
  TRIP_UPDATED: CalendarCheck2,
  REPORT_TARGET: MessageSquareWarning,
  PASSWORD_CHANGED: UserRound,
}

export default function MemberDashboard() {
  useDocumentTitle('Mon espace')
  const { user, refresh } = useAuth()
  const { lang } = useI18n()

  const { data: profile, loading: profileLoading } = useFetch('/profile', [user?.id])
  const { data: upcoming, loading: upcomingLoading } = useFetch('/reservations?statut=UPCOMING&per_page=3', [user?.id])
  const { data: notifications } = useFetch('/notifications?per_page=5', [user?.id])
  const { data: toReview, refetch: refetchToReview } = useFetch('/reservations/to-review', [user?.id])

  const [reviewTarget, setReviewTarget] = useState(null)

  if (profileLoading && !profile) return <PageLoader label="Chargement de votre espace…" />

  const stats = profile?.stats_reservations || {}
  const isDriver = (profile?.roles || []).includes('CONDUCTOR') && profile?.is_driver_verified
  const firstName = profile?.prenom || user?.prenom || ''
  const notifList = (Array.isArray(notifications) ? notifications : []).slice(0, 5)
  const reviewList = Array.isArray(toReview) ? toReview : []

  return (
    <>
      <PageHeader
        title={`Bonjour ${firstName}.`}
        text="Voici ce qui se passe sur votre espace de covoiturage."
        actions={(
          <>
            <Button to="/membre/rechercher" variant="outline" icon={Search}>Rechercher un trajet</Button>
            <Button to={isDriver ? '/conducteur' : '/membre/devenir-conducteur'} icon={Car}>
              {isDriver ? 'Espace conducteur' : 'Devenir conducteur'}
            </Button>
          </>
        )}
      />

      {!profile?.email_verified_at ? (
        <Alert tone="warning" title="Vérifiez votre adresse e-mail">
          Certaines actions restent limitées tant que votre adresse e-mail n’est pas confirmée.
        </Alert>
      ) : null}

      <div className="stat-grid" style={{ marginTop: 18 }}>
        <StatCard
          label="Trajets à venir"
          value={stats.a_venir || 0}
          icon={CalendarCheck2}
          hint="Réservations acceptées"
          to="/membre/reservations?statut=UPCOMING"
          tone="green"
        />
        <StatCard
          label="Demandes en attente"
          value={stats.en_attente || 0}
          icon={Clock3}
          hint="En attente du conducteur"
          to="/membre/reservations?statut=PENDING"
          tone="amber"
        />
        <StatCard
          label="Trajets effectués"
          value={stats.effectues || 0}
          icon={CheckCircle2}
          hint="Historique des trajets"
          to="/membre/reservations?statut=HISTORY"
          tone="blue"
        />
        <StatCard
          label="Réservations au total"
          value={stats.total || 0}
          icon={Ticket}
          hint="Depuis votre inscription"
          to="/membre/reservations"
          tone="dark"
        />
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Prochains trajets</h2>
                <p>Vos réservations acceptées à venir.</p>
              </div>
              <Link to="/membre/reservations?statut=UPCOMING">Tout voir <ArrowRight size={13} /></Link>
            </div>
            <div className={`panel-body ${upcomingLoading ? '' : 'flush'}`}>
              {upcomingLoading ? (
                <p className="muted small">Chargement…</p>
              ) : (upcoming || []).length === 0 ? (
                <EmptyState
                  icon={Car}
                  title="Aucun trajet prévu"
                  text="Recherchez un trajet dans votre établissement et réservez votre place."
                  action={<Button to="/membre/rechercher" variant="outline" icon={Search}>Trouver un trajet</Button>}
                />
              ) : (
                <div style={{ padding: '6px 20px' }}>
                  {(upcoming || []).map((reservation) => (
                    <ReservationMini key={reservation.id} reservation={reservation} />
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>À évaluer</h2>
                <p>Partagez votre expérience avec les autres membres.</p>
              </div>
              <Link to="/membre/evaluations">Mes évaluations <ArrowRight size={13} /></Link>
            </div>
            <div className={`panel-body ${reviewList.length ? 'flush' : ''}`}>
              {reviewList.length === 0 ? (
                <p className="muted small">Aucun trajet en attente d’évaluation. Merci pour votre contribution !</p>
              ) : reviewList.slice(0, 3).map((reservation) => (
                <div key={reservation.id} className="detail-list-item" style={{ paddingInline: 20 }}>
                  <Avatar
                    size={38}
                    user={{
                      photo: reservation.conducteur_photo,
                      prenom: reservation.conducteur_prenom,
                      nom: reservation.conducteur_nom,
                    }}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <strong>{reservation.depart} → {reservation.destination}</strong>
                    <span>{formatDate(reservation.date_depart, lang)} · {reservation.conducteur_prenom} {reservation.conducteur_nom}</span>
                  </div>
                  <Button size="sm" icon={Star} onClick={() => setReviewTarget(reservation)}>Évaluer</Button>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="dash-col">
          <section className="panel">
            <div className="panel-head">
              <h2>Actions rapides</h2>
            </div>
            <div className="panel-body">
              <div className="quick-actions">
                <Link to="/membre/rechercher" className="quick-action primary">
                  <Search size={19} />
                  Rechercher un trajet
                </Link>
                <Link to="/membre/reservations" className="quick-action">
                  <Ticket size={19} />
                  Mes réservations
                </Link>
                <Link to="/membre/evaluations" className="quick-action">
                  <Star size={19} />
                  Mes évaluations
                </Link>
                <Link to="/membre/profil" className="quick-action">
                  <UserRound size={19} />
                  Mon profil
                </Link>
              </div>
            </div>
          </section>

          {!isDriver ? (
            <section className="panel">
              <div className="panel-body">
                <div className="row" style={{ alignItems: 'flex-start', marginBottom: 12 }}>
                  <span className="stat-icon tone-dark"><Car size={20} /></span>
                  <div>
                    <h2 style={{ fontSize: 16 }}>Proposez vos trajets</h2>
                    <p className="muted small" style={{ marginTop: 4 }}>
                      Devenez conducteur vérifié et partagez vos places avec les membres de votre établissement.
                    </p>
                  </div>
                </div>
                {profile?.driver_profile?.statut === 'UNDER_REVIEW' ? (
                  <Alert tone="warning" title="Demande en cours d’examen">
                    Votre établissement étudie votre demande de conducteur.
                  </Alert>
                ) : (
                  <Button to="/membre/devenir-conducteur" variant="dark" full icon={Car}>
                    Devenir conducteur
                  </Button>
                )}
              </div>
            </section>
          ) : (
            <section className="panel">
              <div className="panel-head">
                <h2>Votre profil conducteur</h2>
                <Link to="/conducteur">Espace conducteur <ArrowRight size={13} /></Link>
              </div>
              <div className="panel-body">
                <div className="row-between">
                  <div>
                    <span className="muted small">Note moyenne</span>
                    <div style={{ marginTop: 4 }}>
                      <Rating value={profile?.note_moyenne || 0} />
                    </div>
                  </div>
                  <div style={{ textAlign: 'end' }}>
                    <span className="muted small">Trajets effectués</span>
                    <strong className="display" style={{ fontSize: 24, display: 'block' }}>{profile?.trajets_effectues || 0}</strong>
                  </div>
                </div>
              </div>
            </section>
          )}

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Notifications</h2>
                <p>Les dernières nouvelles de votre espace.</p>
              </div>
              <Link to="/membre/notifications">Tout voir <ArrowRight size={13} /></Link>
            </div>
            <div className="panel-body">
              {notifList.length === 0 ? (
                <div className="row" style={{ gap: 10 }}>
                  <Bell size={18} className="muted" />
                  <span className="muted small">Aucune notification pour le moment.</span>
                </div>
              ) : (
                <div className="notif-mini">
                  {notifList.map((item) => {
                    const Icon = NOTIF_ICONS[item.type] || Bell
                    const link = item.lien ? item.lien.replace(/^\/member(\/|$)/, '/membre$1') : null
                    const content = (
                      <>
                        <span
                          className="notif-type"
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 9,
                            background: Number(item.is_read) ? undefined : 'var(--lime-soft)',
                            color: Number(item.is_read) ? undefined : '#4d6f00',
                          }}
                        >
                          <Icon size={15} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <strong>{item.titre}</strong>
                          <p>{item.message}</p>
                          <time>{relativeTime(item.created_at, lang)}</time>
                        </div>
                      </>
                    )
                    return link ? (
                      <Link key={item.id} to={link} className="notif-mini-item" style={{ alignItems: 'flex-start' }}>
                        {content}
                      </Link>
                    ) : (
                      <div key={item.id} className="notif-mini-item" style={{ alignItems: 'flex-start' }}>{content}</div>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <ReviewModal
        open={!!reviewTarget}
        reservation={reviewTarget}
        onClose={() => setReviewTarget(null)}
        onSubmitted={() => {
          refetchToReview()
          refresh()
        }}
      />
    </>
  )
}
