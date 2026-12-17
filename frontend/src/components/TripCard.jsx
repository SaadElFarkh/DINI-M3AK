import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Clock, MapPin, Users } from 'lucide-react'
import { Avatar, Badge, Rating } from './ui'
import { formatDate, formatTime, money, statusLabels, statusTones } from '../utils/format'

export default function TripCard({ trip, compact = false, actionLabel = 'Détails', to }) {
  const remaining = Number(trip.places_restantes ?? trip.nombre_places_proposees ?? 0)
  const isFull = remaining <= 0
  const href = to || `/trajets/${trip.id}`
  return (
    <article className={`trip-card ${compact ? 'compact' : ''}`}>
      <div className="trip-card-top">
        <div className="trip-route">
          <div className="route-point">
            <span className="route-dot start" />
            <div>
              <span className="route-label">{trip.depart}</span>
              {trip.adresse_depart ? <small>{trip.adresse_depart}</small> : null}
            </div>
          </div>
          <span className="route-line" />
          <div className="route-point">
            <span className="route-dot end" />
            <div>
              <span className="route-label">{trip.destination}</span>
              {trip.adresse_arrivee ? <small>{trip.adresse_arrivee}</small> : null}
            </div>
          </div>
        </div>
        <div className="trip-price">
          <strong>{money(trip.prix)}</strong>
          <span>par place</span>
        </div>
      </div>

      <div className="trip-meta">
        <span><CalendarDays size={15} />{formatDate(trip.date_depart)}</span>
        <span><Clock size={15} />{formatTime(trip.heure_depart)}</span>
        <span className={isFull ? 'text-danger' : ''}><Users size={15} />{remaining} place{remaining > 1 ? 's' : ''}</span>
      </div>

      <div className="trip-card-bottom">
        <div className="trip-driver">
          <Avatar
            size={38}
            user={{ photo: trip.conducteur_photo, prenom: trip.conducteur_prenom, nom: trip.conducteur_nom }}
          />
          <div>
            <strong>{trip.conducteur_prenom} {trip.conducteur_nom}</strong>
            <span className="muted small">
              {trip.institution_nom || 'Membre vérifié'}
              {Number(trip.conducteur_note) > 0 ? <> · <Rating value={trip.conducteur_note} size={12} showValue={false} /> {trip.conducteur_note}</> : null}
            </span>
          </div>
        </div>
        <div className="trip-actions">
          {trip.statut && trip.statut !== 'SCHEDULED' ? (
            <Badge tone={statusTones[trip.statut] || 'grey'}>{statusLabels[trip.statut] || trip.statut}</Badge>
          ) : null}
          <Link className="btn btn-outline btn-sm" to={href}>
            {actionLabel} <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      {trip.marque ? (
        <div className="trip-vehicle">
          <MapPin size={13} />
          {trip.marque} {trip.modele}{trip.couleur ? ` · ${trip.couleur}` : ''}
        </div>
      ) : null}
    </article>
  )
}
