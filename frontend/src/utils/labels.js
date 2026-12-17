/**
 * Shared French labels and tones for administration screens.
 * Kept separate from format.js so status labels stay reusable.
 */

const AUDIT_ACTIONS = {
  MEMBER_ACTIVE: ['Membre activé', 'green'],
  MEMBER_SUSPENDED: ['Membre suspendu', 'red'],
  MEMBER_REJECTED: ['Membre refusé', 'red'],
  MEMBER_PENDING: ['Membre remis en attente', 'amber'],
  DRIVER_VERIFIED: ['Conducteur vérifié', 'green'],
  DRIVER_REVOKED: ['Statut conducteur retiré', 'red'],
  DRIVER_REJECTED: ['Demande conducteur refusée', 'red'],
  DRIVER_APPLICATION: ['Demande conducteur déposée', 'amber'],
  VEHICLE_CREATED: ['Véhicule ajouté', 'blue'],
  VEHICLE_UPDATED: ['Véhicule modifié', 'blue'],
  VEHICLE_VERIFIED: ['Véhicule vérifié', 'green'],
  VEHICLE_REJECTED: ['Véhicule refusé', 'red'],
  VEHICLE_ARCHIVED: ['Véhicule archivé', 'grey'],
  VEHICLE_DELETED: ['Véhicule supprimé', 'grey'],
  TRIP_CREATED: ['Trajet publié', 'blue'],
  TRIP_UPDATED: ['Trajet modifié', 'blue'],
  TRIP_STARTED: ['Trajet démarré', 'lime'],
  TRIP_COMPLETED: ['Trajet terminé', 'green'],
  TRIP_CANCELLED: ['Trajet annulé', 'red'],
  TRIP_CANCELLED_ADMIN: ['Trajet annulé par l’administration', 'red'],
  RESERVATION_CREATED: ['Réservation demandée', 'blue'],
  RESERVATION_ACCEPTED: ['Réservation acceptée', 'green'],
  RESERVATION_REJECTED: ['Réservation refusée', 'red'],
  RESERVATION_CANCELLED: ['Réservation annulée', 'grey'],
  REPORT_CREATED: ['Signalement déposé', 'amber'],
  REPORT_OPEN: ['Signalement ouvert', 'amber'],
  REPORT_UNDER_REVIEW: ['Signalement en examen', 'blue'],
  REPORT_RESOLVED: ['Signalement résolu', 'green'],
  REPORT_REJECTED: ['Signalement rejeté', 'grey'],
  REVIEW_CREATED: ['Avis déposé', 'blue'],
  REVIEW_VISIBLE: ['Avis republié', 'green'],
  REVIEW_HIDDEN: ['Avis masqué', 'grey'],
  INSTITUTION_CREATED: ['Établissement créé', 'green'],
  INSTITUTION_UPDATED: ['Établissement modifié', 'blue'],
  INSTITUTION_ACTIVE: ['Établissement activé', 'green'],
  INSTITUTION_INACTIVE: ['Établissement désactivé', 'grey'],
  ANNOUNCEMENT_SENT: ['Annonce envoyée', 'lime'],
  PROFILE_UPDATED: ['Profil modifié', 'grey'],
  PASSWORD_CHANGED: ['Mot de passe modifié', 'grey'],
  ADMIN_CREATED: ['Administrateur créé', 'green'],
  ADMIN_ACTIVE: ['Administrateur activé', 'green'],
  ADMIN_SUSPENDED: ['Administrateur suspendu', 'red'],
  SETTINGS_UPDATED: ['Paramètres mis à jour', 'blue'],
}

export const auditActions = Object.keys(AUDIT_ACTIONS).sort()

export function auditMeta(action) {
  const known = AUDIT_ACTIONS[action]
  if (known) return { label: known[0], tone: known[1] }
  const fallback = String(action || 'Action')
    .replaceAll('_', ' ')
    .toLowerCase()
  return {
    label: fallback.charAt(0).toUpperCase() + fallback.slice(1),
    tone: 'grey',
  }
}

export const roleLabels = {
  MEMBER: 'Membre',
  DRIVER: 'Conducteur',
  ADMIN: 'Administrateur',
}

export const roleTones = {
  MEMBER: 'grey',
  DRIVER: 'lime',
  ADMIN: 'blue',
}

export const categoryOptions = [
  { value: 'ETUDIANT', label: 'Étudiant' },
  { value: 'EMPLOYE', label: 'Employé' },
  { value: 'ADMINISTRATIF', label: 'Administratif' },
  { value: 'AUTRE', label: 'Autre' },
]

export const reportTypeOptions = [
  { value: 'VEHICULE_NON_CONFORME', label: 'Véhicule non conforme' },
  { value: 'CONDUCTEUR_ABSENT', label: 'Conducteur absent' },
  { value: 'COMPORTEMENT', label: 'Comportement inapproprié' },
  { value: 'SECURITE', label: 'Problème de sécurité' },
  { value: 'AUTRE', label: 'Autre' },
]

export const reportStatusOptions = [
  { value: 'OPEN', label: 'Ouvert' },
  { value: 'UNDER_REVIEW', label: 'En examen' },
  { value: 'RESOLVED', label: 'Résolu' },
  { value: 'REJECTED', label: 'Rejeté' },
]

export const audienceOptions = [
  { value: 'ALL', label: 'Tous les membres' },
  { value: 'MEMBERS', label: 'Membres (hors conducteurs)' },
  { value: 'DRIVERS', label: 'Conducteurs' },
]

export const institutionStatusLabels = {
  ACTIVE: 'Actif',
  INACTIVE: 'Inactif',
}

export const driverStatusLabels = {
  UNDER_REVIEW: 'En examen',
  VERIFIED: 'Vérifié',
  REJECTED: 'Refusé',
  PENDING: 'En attente',
}

export const contactStatusLabels = {
  NEW: 'Nouveau',
  READ: 'Lu',
  ARCHIVED: 'Archivé',
}
