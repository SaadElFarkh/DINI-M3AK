import { Link } from 'react-router-dom'
import {
  ArrowRight, CalendarDays, Car, Clock, Flag, MapPin, Star, Users, Wallet, XCircle,
} from 'lucide-react'
import { Avatar, Badge, Button, StatusBadge } from './ui'
import { formatDate, formatDateTime, formatTime, money } from '../utils/format'

/** Reservation summary card shared by the member dashboard and list pages. */
export default function ReservationCard({
  reservation,
  onCancel,
  onReview,
  onReport,
  actions = true,
  showDriver = true,
}) {
  const r = reservation
  const departure = new Date(`${r.date_depart}T${String(r.heure_depart).slice(0, 8)}`)
  const canCancel = ['PENDING', 'ACCEPTED'].includes(r.statut)
    && r.trip_statut === 'SCHEDULED'
    && departure.getTime() > Date.now()
  const canReview = r.statut === 'COMPLETED' && !r.review_id
  const canReport = ['ACCEPTED', 'COMPLETED'].includes(r.statut)
  const seats = Number(r.nombre_places || 0)

  return (
    <article className="res-card">
      <div className="res-top">
        <div>
          <div className="res-route">
            <MapPin size={17} />
            <span>{r.depart}</span>
            <ArrowRight size={15} />
            <span>{r.destination}</span>
          </div>
          <div className="res-meta" style={{ marginTop: 8 }}>
            <span><CalendarDays size={13} /> {formatDate(r.date_depart)}</span>
            <span><Clock size={13} /> {formatTime(r.heure_depart)}</span>
            <span><Users size={13} /> {seats} place{seats > 1 ? 's' : ''}</span>
            <span><Wallet size={13} /> {money(r.prix)}</span>
          </div>
        </div>
        <StatusBadge status={r.statut} />
      </div>

      {showDriver ? (
        <div className="driver-card">
          <Avatar
            size={40}
            user={{ photo: r.conducteur_photo, prenom: r.conducteur_prenom, nom: r.conducteur_nom }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong>{r.conducteur_prenom} {r.conducteur_nom}</strong>
            <span>
              Conducteur · {r.institution_nom}
              {r.conducteur_telephone ? ` · ${r.conducteur_telephone}` : ''}
            </span>
          </div>
          {r.matricule ? <span className="vehicle-plate">{r.matricule}</span> : null}
        </div>
      ) : null}

      {r.confirmation_statut ? (
        <div className={`res-banner ${r.confirmation_statut === 'CONFIRMED' ? 'success' : 'danger'}`}>
          {r.confirmation_statut === 'CONFIRMED'
            ? 'Vous avez confirmé la conformité du véhicule.'
            : 'Vous avez signalé un véhicule non conforme. Votre établissement a été informé.'}
        </div>
      ) : null}

      {r.cancel_reason ? (
        <div className={`res-banner ${r.statut === 'CANCELLED' || r.statut === 'REJECTED' ? 'danger' : ''}`}>
          <strong>Motif : </strong>{r.cancel_reason}
        </div>
      ) : null}

      <div className="res-foot">
        <div className="res-foot-left">
          {r.trip_statut && r.trip_statut !== 'SCHEDULED' ? (
            <Badge tone="grey">Trajet {r.trip_statut === 'COMPLETED' ? 'terminé' : r.trip_statut === 'CANCELLED' ? 'annulé' : 'en cours'}</Badge>
          ) : null}
          <span className="muted tiny">Demande du {formatDateTime(r.date_reservation)}</span>
        </div>

        {actions ? (
          <div className="res-actions">
            <Button to={`/membre/reservations/${r.id}`} variant="outline" size="sm" iconRight={ArrowRight}>
              Détails
            </Button>
            {canReview ? (
              <Button size="sm" icon={Star} onClick={() => onReview?.(r)}>
                Évaluer
              </Button>
            ) : null}
            {canReport ? (
              <Button variant="ghost" size="sm" icon={Flag} onClick={() => onReport?.(r)}>
                Signaler
              </Button>
            ) : null}
            {canCancel ? (
              <Button variant="danger" size="sm" icon={XCircle} onClick={() => onCancel?.(r)}>
                Annuler
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  )
}

/** Small trip line used in dashboard panels. */
export function ReservationMini({ reservation }) {
  return (
    <Link to={`/membre/reservations/${reservation.id}`} className="detail-list-item">
      <span className="timeline-icon">
        <Car size={15} />
      </span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <strong>{reservation.depart} → {reservation.destination}</strong>
        <span>{formatDate(reservation.date_depart)} · {formatTime(reservation.heure_depart)}</span>
      </div>
      <StatusBadge status={reservation.statut} />
    </Link>
  )
}
