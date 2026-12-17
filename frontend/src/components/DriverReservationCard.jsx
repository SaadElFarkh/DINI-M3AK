import {
  BadgeCheck, CalendarDays, Check, Clock, MapPin, MessageSquare, Phone, ShieldCheck, Users, X,
} from 'lucide-react'
import { Avatar, Button, StatusBadge } from './ui'
import { formatDate, formatDateTime, formatTime } from '../utils/format'

/**
 * Reservation request shown inside the driver area.
 * The driver sees the passenger's details and can accept or refuse a
 * pending request. Contact details are only displayed once the request
 * has been accepted (or the ride is completed).
 */
export default function DriverReservationCard({
  reservation,
  onAccept,
  onReject,
  busy = false,
  showTrip = true,
  actions = true,
}) {
  const r = reservation
  const pending = r.statut === 'PENDING'
  const contactVisible = ['ACCEPTED', 'COMPLETED'].includes(r.statut)
  const seats = Number(r.nombre_places || 1)

  return (
    <article className="res-card">
      <div className="res-top">
        <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
          <Avatar
            size={44}
            user={{ photo: r.passager_photo, prenom: r.passager_prenom, nom: r.passager_nom }}
          />
          <div style={{ minWidth: 0 }}>
            <div className="res-route" style={{ fontSize: 15 }}>
              {r.passager_prenom} {r.passager_nom}
            </div>
            <div className="res-meta" style={{ marginTop: 6 }}>
              <span><Users size={13} /> {seats} place{seats > 1 ? 's' : ''}</span>
              <span><CalendarDays size={13} /> Demande du {formatDateTime(r.date_reservation)}</span>
              <span><ShieldCheck size={13} /> {r.institution_nom}</span>
            </div>
          </div>
        </div>
        <StatusBadge status={r.statut} />
      </div>

      {showTrip ? (
        <div className="res-meta">
          <span><MapPin size={13} /> {r.depart} → {r.destination}</span>
          <span><CalendarDays size={13} /> {formatDate(r.date_depart)}</span>
          <span><Clock size={13} /> {formatTime(r.heure_depart)}</span>
        </div>
      ) : null}

      {r.message ? (
        <div className="res-banner">
          <MessageSquare size={13} style={{ verticalAlign: '-2px', marginInlineEnd: 6 }} />
          {r.message}
        </div>
      ) : null}

      {contactVisible && (r.passager_telephone || r.identifiant_membre) ? (
        <div className="res-banner success">
          <strong>Contact passager : </strong>
          {r.passager_telephone || 'Téléphone non renseigné'}
          {r.identifiant_membre ? ` · Identifiant ${r.identifiant_membre}` : ''}
        </div>
      ) : null}

      {r.statut === 'REJECTED' && r.cancel_reason ? (
        <div className="res-banner danger"><strong>Motif du refus : </strong>{r.cancel_reason}</div>
      ) : null}

      {r.statut === 'CANCELLED' && r.cancel_reason ? (
        <div className="res-banner danger"><strong>Motif de l’annulation : </strong>{r.cancel_reason}</div>
      ) : null}

      {pending && actions ? (
        <div className="res-foot">
          <div className="res-foot-left">
            <span className="muted tiny">
              <Phone size={12} style={{ verticalAlign: '-2px', marginInlineEnd: 4 }} />
              Les coordonnées seront partagées après acceptation.
            </span>
          </div>
          <div className="res-actions">
            <Button variant="ghost" size="sm" icon={X} onClick={() => onReject?.(r)} disabled={busy}>
              Refuser
            </Button>
            <Button size="sm" icon={Check} onClick={() => onAccept?.(r)} loading={busy}>
              Accepter
            </Button>
          </div>
        </div>
      ) : null}

      {!pending && r.statut === 'ACCEPTED' ? (
        <div className="res-foot">
          <div className="res-foot-left">
            <BadgeCheck size={14} className="text-green" />
            <span className="muted tiny">Passager confirmé pour ce trajet.</span>
          </div>
        </div>
      ) : null}
    </article>
  )
}
