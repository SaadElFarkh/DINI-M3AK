import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft, BadgeCheck, Car, CheckCircle2, Flag, Mail, MapPin, Phone, ShieldCheck,
  Star, Ticket, UserRound, Users, XCircle,
} from 'lucide-react'
import {
  Alert, Avatar, Badge, Button, Card, EmptyState, InfoRow, Modal, PageLoader, Rating, Select,
  StatusBadge, Textarea,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import ReasonModal from '../../components/ReasonModal'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../components/ConfirmDialog'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate, formatDateTime, money } from '../../utils/format'
import { categoryOptions, roleLabels } from '../../utils/labels'

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Activer le compte' },
  { value: 'PENDING', label: 'Remettre en attente' },
  { value: 'SUSPENDED', label: 'Suspendre le compte' },
  { value: 'REJECTED', label: 'Refuser le compte' },
]

export default function AdminMemberDetail() {
  useDocumentTitle('Fiche membre')
  const { id } = useParams()
  const { toast } = useToast()
  const confirm = useConfirm()
  const { data: member, loading, error, refetch } = useFetch(`/admin/users/${id}`, [id])

  const [statusOpen, setStatusOpen] = useState(false)
  const [statusForm, setStatusForm] = useState({ statut: 'ACTIVE', motif: '' })
  const [statusError, setStatusError] = useState(null)
  const [savingStatus, setSavingStatus] = useState(false)
  const [busyRole, setBusyRole] = useState(false)
  const [rejectDriverOpen, setRejectDriverOpen] = useState(false)
  const [savingDriver, setSavingDriver] = useState(false)

  if (loading && !member) return <PageLoader label="Chargement de la fiche membre…" />

  if (error && !member) {
    return (
      <>
        <PageHeader title="Fiche membre" />
        <div className="error-box">
          <strong>Membre introuvable</strong>
          <span>{error.message}</span>
          <Button to="/admin/membres" variant="outline" icon={ArrowLeft}>Retour aux membres</Button>
        </div>
      </>
    )
  }

  if (!member) return null

  const roles = member.roles || []
  const isDriver = roles.includes('CONDUCTOR')
  const driverProfile = member.driver_profile
  const vehicles = member.vehicles || []
  const reservations = member.reservations || []
  const trips = member.trips || []
  const reports = member.reports_against || []

  const openStatus = () => {
    setStatusForm({ statut: member.account_status === 'PENDING' ? 'ACTIVE' : 'SUSPENDED', motif: '' })
    setStatusError(null)
    setStatusOpen(true)
  }

  const saveStatus = async (event) => {
    event.preventDefault()
    setStatusError(null)
    if (statusForm.statut !== 'ACTIVE' && statusForm.motif.trim().length < 5) {
      setStatusError('Un motif d’au moins 5 caractères est requis.')
      return
    }
    setSavingStatus(true)
    try {
      await api.patch(`/admin/users/${member.id}/status`, {
        statut: statusForm.statut,
        motif: statusForm.motif.trim() || null,
      })
      toast('Statut du membre mis à jour.')
      setStatusOpen(false)
      refetch()
    } catch (err) {
      setStatusError(err.message)
    } finally {
      setSavingStatus(false)
    }
  }

  const toggleDriver = async () => {
    const add = !isDriver
    const ok = await confirm({
      title: add ? 'Accorder le statut conducteur ?' : 'Retirer le statut conducteur ?',
      message: add
        ? 'Le membre pourra publier des trajets avec un véhicule vérifié.'
        : 'Le membre ne pourra plus publier de trajets. Ses trajets existants ne sont pas supprimés.',
      confirmLabel: add ? 'Accorder le statut' : 'Retirer le statut',
      tone: add ? 'primary' : 'danger',
    })
    if (!ok) return
    setBusyRole(true)
    try {
      await api.patch(`/admin/users/${member.id}/roles`, { role: 'CONDUCTOR', action: add ? 'add' : 'remove' })
      toast(add ? 'Statut conducteur accordé et vérifié.' : 'Statut conducteur retiré.')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyRole(false)
    }
  }

  const verifyDriver = async () => {
    setSavingDriver(true)
    try {
      await api.patch(`/admin/drivers/${member.id}/verify`)
      toast('Profil conducteur vérifié.')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSavingDriver(false)
    }
  }

  const rejectDriver = async (motif) => {
    setSavingDriver(true)
    try {
      await api.patch(`/admin/drivers/${member.id}/reject`, { motif })
      toast('Demande conducteur refusée.')
      setRejectDriverOpen(false)
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSavingDriver(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Fiche membre"
        text="Consultez l’activité du compte et gérez ses accès."
        actions={(
          <>
            <Button to="/admin/membres" variant="outline" icon={ArrowLeft}>Membres</Button>
            <Button onClick={openStatus} variant="dark">Modifier le statut</Button>
          </>
        )}
      />

      <section className="profile-header" style={{ marginBottom: 18 }}>
        <Avatar user={member} size={78} />
        <div className="profile-id">
          <h1>{member.prenom} {member.nom}</h1>
          <p>{member.email} · {member.institution_nom || 'Sans établissement'}</p>
          <div className="profile-tags">
            {roles.map((role) => (
              <span key={role} className={`role-pill ${role === 'CONDUCTOR' ? 'driver' : role === 'ADMIN' ? 'admin' : ''}`}>
                {roleLabels[role] || role}
              </span>
            ))}
            <StatusBadge status={member.account_status} />
            {member.email_verified_at ? <Badge tone="lime"><BadgeCheck size={12} /> E-mail vérifié</Badge> : <Badge tone="amber">E-mail non vérifié</Badge>}
          </div>
        </div>
        <div className="profile-stats">
          <div><strong>{reservations.length}</strong><span>réservations</span></div>
          <div><strong>{trips.length}</strong><span>trajets publiés</span></div>
          <div><strong>{Number(member.note_moyenne || 0).toFixed(1)}</strong><span>note moyenne</span></div>
        </div>
      </section>

      <div className="detail-layout">
        <div className="detail-main">
          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h2 className="section-title">Informations personnelles</h2>
              <UserRound size={18} className="muted" />
            </div>
            <div className="info-grid">
              <InfoRow label="E-mail" icon={Mail}>{member.email}</InfoRow>
              <InfoRow label="Téléphone" icon={Phone}>{member.telephone || 'Non renseigné'}</InfoRow>
              <InfoRow label="Identifiant" icon={Users}>{member.identifiant_membre || 'Non renseigné'}</InfoRow>
              <InfoRow label="Catégorie" icon={UserRound}>{categoryOptions.find((option) => option.value === member.categorie)?.label || member.categorie}</InfoRow>
              <InfoRow label="Inscription" icon={CheckCircle2}>{formatDate(member.created_at)}</InfoRow>
              <InfoRow label="E-mail vérifié le" icon={ShieldCheck}>{member.email_verified_at ? formatDateTime(member.email_verified_at) : 'Non vérifié'}</InfoRow>
            </div>
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="section-title">Profil conducteur</h2>
                <p className="muted small">Vérifiez ou retirez le statut conducteur.</p>
              </div>
              <Car size={18} className="muted" />
            </div>
            {driverProfile ? (
              <>
                <div className="row-between" style={{ marginBottom: 12 }}>
                  <div>
                    <span className="muted small">Statut du dossier</span>
                    <div style={{ marginTop: 4 }}><StatusBadge status={driverProfile.statut} /></div>
                  </div>
                  <span className="muted tiny">Déposé le {formatDate(driverProfile.submitted_at)}</span>
                </div>
                {driverProfile.motif_rejet ? (
                  <Alert tone="danger" title="Motif du dernier refus">{driverProfile.motif_rejet}</Alert>
                ) : null}
                <div className="row-wrap" style={{ marginTop: 12 }}>
                  {driverProfile.statut !== 'VERIFIED' || !isDriver ? (
                    <Button icon={BadgeCheck} onClick={verifyDriver} loading={savingDriver}>Vérifier le conducteur</Button>
                  ) : null}
                  {driverProfile.statut === 'UNDER_REVIEW' || driverProfile.statut === 'VERIFIED' ? (
                    <Button variant="outline" icon={XCircle} onClick={() => setRejectDriverOpen(true)}>Refuser / retirer</Button>
                  ) : null}
                  <Button variant={isDriver ? 'danger' : 'outline'} onClick={toggleDriver} loading={busyRole}>
                    {isDriver ? 'Retirer le rôle conducteur' : 'Accorder le rôle conducteur'}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="muted small" style={{ marginBottom: 12 }}>
                  Ce membre n’a pas encore déposé de demande conducteur.
                </p>
                <Button variant="outline" icon={BadgeCheck} onClick={toggleDriver} loading={busyRole}>
                  Accorder directement le statut conducteur
                </Button>
              </>
            )}
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h2 className="section-title">Véhicules</h2>
              <Badge tone="grey">{vehicles.length}</Badge>
            </div>
            {vehicles.length === 0 ? (
              <p className="muted small">Aucun véhicule enregistré.</p>
            ) : (
              <div className="detail-list">
                {vehicles.map((vehicle) => (
                  <div className="detail-list-item" key={vehicle.id}>
                    <Car size={16} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong>{vehicle.marque} {vehicle.modele} · {vehicle.matricule}</strong>
                      <span>{vehicle.couleur} · {vehicle.nombre_places} places · {vehicle.trips_count || 0} trajet(s)</span>
                    </div>
                    <StatusBadge status={vehicle.statut_verification} />
                  </div>
                ))}
              </div>
            )}
            {vehicles.length ? <Button to="/admin/vehicules" variant="outline" size="sm" style={{ marginTop: 10 }}>Gérer les véhicules</Button> : null}
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h2 className="section-title">Trajets publiés</h2>
              <Badge tone="grey">{trips.length}</Badge>
            </div>
            {trips.length === 0 ? (
              <p className="muted small">Aucun trajet publié.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr><th>Trajet</th><th>Date</th><th>Prix</th><th>Statut</th></tr>
                  </thead>
                  <tbody>
                    {trips.map((trip) => (
                      <tr key={trip.id}>
                        <td><div className="route-cell"><strong>{trip.depart} → {trip.destination}</strong><span>{trip.places_restantes}/{trip.nombre_places_proposees} place(s)</span></div></td>
                        <td className="tiny">{formatDate(trip.date_depart)}</td>
                        <td className="num">{money(trip.prix)}</td>
                        <td><StatusBadge status={trip.statut} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="detail-side">
          <Card className="card-pad">
            <h2 className="section-title">Dernières réservations</h2>
            {reservations.length === 0 ? (
              <p className="muted small" style={{ marginTop: 8 }}>Aucune réservation.</p>
            ) : (
              <div className="detail-list" style={{ marginTop: 8 }}>
                {reservations.map((reservation) => (
                  <div className="detail-list-item" key={reservation.id}>
                    <Ticket size={15} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong>{reservation.depart} → {reservation.destination}</strong>
                      <span>{formatDate(reservation.date_depart)} · {reservation.nombre_places} place(s)</span>
                    </div>
                    <StatusBadge status={reservation.statut} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 8 }}>
              <h2 className="section-title">Signalements reçus</h2>
              <Badge tone={reports.length ? 'red' : 'grey'}>{reports.length}</Badge>
            </div>
            {reports.length === 0 ? (
              <p className="muted small">Aucun signalement visant ce membre.</p>
            ) : (
              <div className="detail-list">
                {reports.map((report) => (
                  <div className="detail-list-item" key={report.id}>
                    <Flag size={15} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong>{report.type}</strong>
                      <span>{report.description?.slice(0, 90)}{report.description?.length > 90 ? '…' : ''}</span>
                    </div>
                    <StatusBadge status={report.statut} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="card-pad">
            <h2 className="section-title">Réputation</h2>
            <div className="row-between" style={{ marginTop: 10 }}>
              <div>
                <span className="muted small">Note moyenne</span>
                <div style={{ marginTop: 4 }}><Rating value={member.note_moyenne || 0} /></div>
              </div>
              <Star size={22} className="muted" />
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        title="Modifier le statut du compte"
        subtitle={`${member.prenom} ${member.nom} · ${member.email}`}
        size="sm"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setStatusOpen(false)}>Annuler</Button>
            <Button type="submit" form="status-form" loading={savingStatus} variant="dark">Enregistrer</Button>
          </>
        )}
      >
        <form id="status-form" className="stack" onSubmit={saveStatus}>
          {statusError ? <Alert tone="danger" title="Action impossible">{statusError}</Alert> : null}
          <Select
            label="Nouveau statut"
            name="statut"
            value={statusForm.statut}
            onChange={(event) => setStatusForm((current) => ({ ...current, statut: event.target.value }))}
            required
          >
            {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
          <Textarea
            label="Motif"
            name="motif"
            value={statusForm.motif}
            onChange={(event) => setStatusForm((current) => ({ ...current, motif: event.target.value }))}
            placeholder="Expliquez la décision (obligatoire sauf activation)…"
            hint="Le membre reçoit une notification avec ce motif."
            rows={3}
          />
        </form>
      </Modal>

      <ReasonModal
        open={rejectDriverOpen}
        onClose={() => setRejectDriverOpen(false)}
        onSubmit={rejectDriver}
        loading={savingDriver}
        title="Refuser le profil conducteur ?"
        message="Le membre perdra le statut conducteur et ne pourra plus publier de trajets."
        label="Motif du refus"
        placeholder="Précisez la raison (5 caractères minimum)."
        confirmLabel="Refuser le profil"
      />
    </>
  )
}
