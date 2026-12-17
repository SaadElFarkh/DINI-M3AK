export const statusLabels = {
  PENDING: 'En attente',
  ACCEPTED: 'Acceptée',
  REJECTED: 'Refusée',
  CANCELLED: 'Annulée',
  COMPLETED: 'Terminée',
  SCHEDULED: 'Planifié',
  IN_PROGRESS: 'En cours',
  ACTIVE: 'Actif',
  SUSPENDED: 'Suspendu',
  UNDER_REVIEW: 'En examen',
  VERIFIED: 'Vérifié',
  OPEN: 'Ouvert',
  RESOLVED: 'Résolu',
  VISIBLE: 'Visible',
  HIDDEN: 'Masqué',
  NEW: 'Nouveau',
  READ: 'Lu',
  ARCHIVED: 'Archivé',
  CONFIRMED: 'Conforme',
  MISMATCH: 'Non conforme',
  ETUDIANT: 'Étudiant',
  EMPLOYE: 'Employé',
  ADMINISTRATIF: 'Administratif',
  AUTRE: 'Autre',
  MEMBER: 'Membre',
  DRIVER: 'Conducteur',
  ADMIN: 'Administrateur',
  VEHICULE_NON_CONFORME: 'Véhicule non conforme',
  CONDUCTEUR_ABSENT: 'Conducteur absent',
  COMPORTEMENT: 'Comportement',
  SECURITE: 'Sécurité',
}

export const statusTones = {
  PENDING: 'amber',
  ACCEPTED: 'green',
  REJECTED: 'red',
  CANCELLED: 'grey',
  COMPLETED: 'blue',
  SCHEDULED: 'green',
  IN_PROGRESS: 'blue',
  ACTIVE: 'green',
  SUSPENDED: 'red',
  UNDER_REVIEW: 'amber',
  VERIFIED: 'green',
  OPEN: 'amber',
  RESOLVED: 'green',
  VISIBLE: 'green',
  HIDDEN: 'grey',
  NEW: 'blue',
  READ: 'grey',
  ARCHIVED: 'grey',
  CONFIRMED: 'green',
  MISMATCH: 'red',
}

export function money(value) {
  const number = Number(value || 0)
  if (!number) return 'Gratuit'
  return `${number.toFixed(number % 1 === 0 ? 0 : 2)} MAD`
}

export function formatDate(value, lang = 'fr') {
  if (!value) return '—'
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function formatShortDate(value, lang = 'fr') {
  if (!value) return '—'
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(lang === 'ar' ? 'ar-MA' : 'fr-FR', { day: '2-digit', month: 'short' })
}

export function formatTime(value) {
  if (!value) return '—'
  return String(value).slice(0, 5)
}

export function formatDateTime(value, lang = 'fr') {
  if (!value) return '—'
  const date = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function relativeTime(value, lang = 'fr') {
  if (!value) return ''
  const date = new Date(String(value).replace(' ', 'T'))
  const diff = Math.round((date.getTime() - Date.now()) / 1000)
  const rtf = new Intl.RelativeTimeFormat(lang === 'ar' ? 'ar' : 'fr', { numeric: 'auto' })
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ]
  for (const [unit, seconds] of units) {
    if (Math.abs(diff) >= seconds) {
      return rtf.format(Math.round(diff / seconds), unit)
    }
  }
  return rtf.format(diff, 'second')
}

export function initials(prenom, nom) {
  return `${(prenom || '')[0] || ''}${(nom || '')[0] || ''}`.toUpperCase() || 'DM'
}

export function todayISO(offset = 0) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return date.toISOString().slice(0, 10)
}

export function tripDateTime(trip) {
  if (!trip) return null
  return new Date(`${trip.date_depart}T${String(trip.heure_depart).slice(0, 8)}`)
}

export function isPastTrip(trip) {
  const date = tripDateTime(trip)
  return date ? date.getTime() < Date.now() : false
}
