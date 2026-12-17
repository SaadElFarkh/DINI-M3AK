import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle, BadgeCheck, CalendarDays, Camera, Car, CheckCircle2, KeyRound, Mail,
  Phone, ShieldCheck, Trash2, UserRound,
} from 'lucide-react'
import {
  Alert, Avatar, Badge, Button, Card, Input, Modal, PageLoader, Select, StatusBadge,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../components/ConfirmDialog'
import { useFetch } from '../../hooks/useFetch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate, formatDateTime, statusLabels } from '../../utils/format'

const CATEGORIES = [
  { value: 'ETUDIANT', label: 'Étudiant' },
  { value: 'EMPLOYE', label: 'Employé' },
  { value: 'ADMINISTRATIF', label: 'Administratif' },
  { value: 'AUTRE', label: 'Autre' },
]

export default function Profile() {
  useDocumentTitle('Mon profil')
  const { refresh, clear } = useAuth()
  const { toast } = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const photoInput = useRef(null)

  const { data: profile, loading, error, refetch } = useFetch('/profile')

  const [form, setForm] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [savingProfile, setSavingProfile] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [passwords, setPasswords] = useState({ current_password: '', password: '', password_confirmation: '' })
  const [passwordErrors, setPasswordErrors] = useState({})
  const [savingPassword, setSavingPassword] = useState(false)

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteForm, setDeleteForm] = useState({ password: '', confirmation: '' })
  const [deleteError, setDeleteError] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (profile) {
      setForm({
        nom: profile.nom || '',
        prenom: profile.prenom || '',
        telephone: profile.telephone || '',
        categorie: profile.categorie || 'ETUDIANT',
        identifiant_membre: profile.identifiant_membre || '',
      })
    }
  }, [profile])

  if (loading && !profile) return <PageLoader label="Chargement de votre profil…" />

  if (error && !profile) {
    return (
      <>
        <PageHeader title="Mon profil" />
        <div className="error-box">
          <strong>Impossible de charger votre profil</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      </>
    )
  }

  if (!profile || !form) return null

  const isDriver = profile.roles?.includes('CONDUCTOR') && profile.is_driver_verified
  const driverProfile = profile.driver_profile

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: undefined }))
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    setSavingProfile(true)
    setFieldErrors({})
    try {
      await api.put('/profile', {
        nom: form.nom.trim(),
        prenom: form.prenom.trim(),
        telephone: form.telephone.trim() || null,
        categorie: form.categorie,
        identifiant_membre: form.identifiant_membre.trim() || null,
      })
      toast('Votre profil a été mis à jour.')
      await Promise.all([refresh(), refetch()])
    } catch (err) {
      setFieldErrors(err.fields || {})
      toast(err.message, 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const uploadPhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const data = new FormData()
    data.append('photo', file)
    setUploading(true)
    try {
      await api.post('/profile/photo', data)
      toast('Photo de profil mise à jour.')
      await Promise.all([refresh(), refetch()])
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setUploading(false)
    }
  }

  const removePhoto = async () => {
    const ok = await confirm({
      title: 'Supprimer votre photo ?',
      message: 'Votre profil affichera vos initiales à la place.',
      confirmLabel: 'Supprimer la photo',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await api.delete('/profile/photo')
      toast('Photo supprimée.')
      await Promise.all([refresh(), refetch()])
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    setPasswordErrors({})
    if (passwords.password.length < 8) {
      setPasswordErrors({ password: '8 caractères minimum.' })
      return
    }
    if (passwords.password !== passwords.password_confirmation) {
      setPasswordErrors({ password_confirmation: 'Les deux mots de passe ne correspondent pas.' })
      return
    }
    setSavingPassword(true)
    try {
      await api.post('/profile/password', passwords)
      toast('Votre mot de passe a été mis à jour.')
      setPasswords({ current_password: '', password: '', password_confirmation: '' })
    } catch (err) {
      setPasswordErrors(err.fields || {})
      toast(err.message, 'error')
    } finally {
      setSavingPassword(false)
    }
  }

  const deleteAccount = async (event) => {
    event.preventDefault()
    setDeleteError(null)
    if (deleteForm.confirmation !== 'SUPPRIMER') {
      setDeleteError('Saisissez exactement SUPPRIMER pour confirmer.')
      return
    }
    setDeleting(true)
    try {
      await api.delete('/profile', { data: deleteForm })
      toast('Votre compte a été supprimé.')
      clear()
      navigate('/', { replace: true })
    } catch (err) {
      setDeleteError(err.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Mon profil"
        text="Gérez vos informations personnelles, votre photo et la sécurité de votre compte."
      />

      <section className="profile-header">
        <Avatar user={profile} size={84} />
        <div className="profile-id">
          <h1>{profile.prenom} {profile.nom}</h1>
          <p>{profile.email} · {profile.institution?.nom || 'Sans établissement'}</p>
          <div className="profile-tags">
            {(profile.roles || []).map((role) => (
              <Badge key={role} tone={role === 'CONDUCTOR' ? 'lime' : role === 'ADMIN' ? 'blue' : 'grey'}>
                {statusLabels[role] || role}
              </Badge>
            ))}
            {profile.email_verified_at ? (
              <Badge tone="lime"><BadgeCheck size={12} /> E-mail vérifié</Badge>
            ) : (
              <Badge tone="amber">E-mail non vérifié</Badge>
            )}
            {profile.account_status !== 'ACTIVE' ? <StatusBadge status={profile.account_status} /> : null}
          </div>
        </div>
        <div className="profile-stats">
          <div>
            <strong>{profile.stats_reservations?.effectues || 0}</strong>
            <span>trajets effectués</span>
          </div>
          <div>
            <strong>{profile.trajets_effectues || 0}</strong>
            <span>trajets totaux</span>
          </div>
          <div>
            <strong>{Number(profile.note_moyenne || 0).toFixed(1)}</strong>
            <span>note moyenne</span>
          </div>
        </div>
      </section>

      <div className="split" style={{ marginTop: 18 }}>
        <div className="stack">
          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 16 }}>
              <div>
                <h2 className="section-title">Informations personnelles</h2>
                <p className="muted small">Votre établissement peut vérifier ces informations.</p>
              </div>
              <UserRound size={19} className="muted" />
            </div>
            <form className="stack" onSubmit={saveProfile}>
              <div className="form-row">
                <Input
                  label="Prénom"
                  name="prenom"
                  value={form.prenom}
                  onChange={(event) => update('prenom', event.target.value)}
                  error={fieldErrors.prenom}
                  required
                />
                <Input
                  label="Nom"
                  name="nom"
                  value={form.nom}
                  onChange={(event) => update('nom', event.target.value)}
                  error={fieldErrors.nom}
                  required
                />
              </div>
              <div className="form-row">
                <Input
                  label="Téléphone"
                  name="telephone"
                  type="tel"
                  icon={Phone}
                  placeholder="+212 6 00 00 00 00"
                  value={form.telephone}
                  onChange={(event) => update('telephone', event.target.value)}
                  error={fieldErrors.telephone}
                  hint="Partagé avec le conducteur ou le passager uniquement après acceptation."
                />
                <Input
                  label="Identifiant membre"
                  name="identifiant_membre"
                  value={form.identifiant_membre}
                  onChange={(event) => update('identifiant_membre', event.target.value)}
                  error={fieldErrors.identifiant_membre}
                  hint="Matricule ou numéro étudiant (facultatif)."
                />
              </div>
              <div className="form-row">
                <Select
                  label="Catégorie"
                  name="categorie"
                  value={form.categorie}
                  onChange={(event) => update('categorie', event.target.value)}
                  error={fieldErrors.categorie}
                  required
                >
                  {CATEGORIES.map((category) => (
                    <option key={category.value} value={category.value}>{category.label}</option>
                  ))}
                </Select>
                <Input
                  label="Adresse e-mail"
                  name="email"
                  icon={Mail}
                  value={profile.email}
                  disabled
                  hint="Contactez votre établissement pour modifier votre e-mail."
                />
              </div>
              <div className="row-between" style={{ marginTop: 4 }}>
                <span className="muted tiny">Membre depuis le {formatDate(profile.created_at)}</span>
                <Button type="submit" loading={savingProfile}>Enregistrer les modifications</Button>
              </div>
            </form>
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 16 }}>
              <div>
                <h2 className="section-title">Photo de profil</h2>
                <p className="muted small">Format JPG ou PNG, 5 Mo maximum.</p>
              </div>
              <Camera size={19} className="muted" />
            </div>
            <div className="photo-upload">
              <Avatar user={profile} size={72} />
              <div className="row-wrap">
                <Button
                  variant="outline"
                  icon={Camera}
                  loading={uploading}
                  onClick={() => photoInput.current?.click()}
                >
                  {profile.photo ? 'Changer la photo' : 'Ajouter une photo'}
                </Button>
                {profile.photo ? (
                  <Button variant="ghost" icon={Trash2} onClick={removePhoto}>Supprimer</Button>
                ) : null}
                <input
                  ref={photoInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={uploadPhoto}
                  aria-label="Choisir une photo de profil"
                />
              </div>
            </div>
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 16 }}>
              <div>
                <h2 className="section-title">Sécurité</h2>
                <p className="muted small">Modifiez votre mot de passe régulièrement.</p>
              </div>
              <KeyRound size={19} className="muted" />
            </div>
            <form className="stack" onSubmit={changePassword}>
              <Input
                label="Mot de passe actuel"
                name="current_password"
                type="password"
                autoComplete="current-password"
                value={passwords.current_password}
                onChange={(event) => setPasswords((current) => ({ ...current, current_password: event.target.value }))}
                error={passwordErrors.current_password}
                required
              />
              <div className="form-row">
                <Input
                  label="Nouveau mot de passe"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  value={passwords.password}
                  onChange={(event) => setPasswords((current) => ({ ...current, password: event.target.value }))}
                  error={passwordErrors.password}
                  hint="8 caractères minimum, différent de l’ancien."
                  required
                />
                <Input
                  label="Confirmer le nouveau mot de passe"
                  name="password_confirmation"
                  type="password"
                  autoComplete="new-password"
                  value={passwords.password_confirmation}
                  onChange={(event) => setPasswords((current) => ({ ...current, password_confirmation: event.target.value }))}
                  error={passwordErrors.password_confirmation}
                  required
                />
              </div>
              <div className="row-between">
                <span className="muted tiny">Une notification vous sera envoyée après modification.</span>
                <Button type="submit" variant="dark" loading={savingPassword}>Mettre à jour</Button>
              </div>
            </form>
          </Card>

          <Card className="card-pad" style={{ borderColor: '#f0c4c4' }}>
            <div className="row-between" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="section-title" style={{ color: 'var(--red)' }}>Supprimer mon compte</h2>
                <p className="muted small">Cette action est définitive et supprime vos données personnelles.</p>
              </div>
              <Trash2 size={19} style={{ color: 'var(--red)' }} />
            </div>
            <Alert tone="danger" title="Avant de continuer" icon={AlertTriangle}>
              Annulez vos trajets à venir et assurez-vous de ne plus avoir de réservation active.
              La suppression est impossible si vous avez des trajets en cours.
            </Alert>
            <div style={{ marginTop: 12 }}>
              <Button variant="danger" onClick={() => setDeleteOpen(true)} icon={Trash2}>
                Supprimer mon compte
              </Button>
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card className="card-pad">
            <h2 className="section-title">Statut du compte</h2>
            <div className="detail-list" style={{ marginTop: 8 }}>
              <div className="detail-list-item">
                <ShieldCheck size={16} />
                <div>
                  <strong>Statut</strong>
                  <span>{statusLabels[profile.account_status] || profile.account_status}</span>
                </div>
                <StatusBadge status={profile.account_status} />
              </div>
              <div className="detail-list-item">
                <CheckCircle2 size={16} />
                <div>
                  <strong>E-mail vérifié</strong>
                  <span>{profile.email_verified_at ? formatDateTime(profile.email_verified_at) : 'Vérification requise'}</span>
                </div>
                {profile.email_verified_at ? <Badge tone="green">Oui</Badge> : <Badge tone="amber">Non</Badge>}
              </div>
              <div className="detail-list-item">
                <CalendarDays size={16} />
                <div>
                  <strong>Inscription</strong>
                  <span>{formatDate(profile.created_at)}</span>
                </div>
              </div>
              <div className="detail-list-item">
                <Mail size={16} />
                <div>
                  <strong>Établissement</strong>
                  <span>{profile.institution?.nom || 'Non rattaché'}</span>
                </div>
              </div>
            </div>
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h2 className="section-title">Espace conducteur</h2>
              <Car size={19} className="muted" />
            </div>
            {isDriver ? (
              <>
                <Alert tone="success" title="Conducteur vérifié" icon={BadgeCheck}>
                  Vous pouvez publier des trajets et gérer les demandes de réservation.
                </Alert>
                <Button to="/conducteur" variant="dark" full icon={Car} style={{ marginTop: 12 }}>
                  Accéder à l’espace conducteur
                </Button>
              </>
            ) : driverProfile ? (
              <>
                <div className="row-between" style={{ marginBottom: 10 }}>
                  <span className="muted small">Demande conducteur</span>
                  <StatusBadge status={driverProfile.statut} />
                </div>
                {driverProfile.statut === 'REJECTED' && driverProfile.motif_rejet ? (
                  <Alert tone="danger" title="Demande refusée">{driverProfile.motif_rejet}</Alert>
                ) : (
                  <p className="muted small">
                    {driverProfile.statut === 'UNDER_REVIEW'
                      ? 'Votre demande est en cours d’examen par votre établissement.'
                      : 'Votre demande de conducteur a été traitée.'}
                  </p>
                )}
                <Button to="/membre/devenir-conducteur" variant="outline" full style={{ marginTop: 12 }}>
                  Voir ma demande
                </Button>
              </>
            ) : (
              <>
                <p className="muted small" style={{ marginBottom: 12 }}>
                  Proposez vos trajets et partagez vos places avec les membres de votre établissement.
                </p>
                <Button to="/membre/devenir-conducteur" variant="dark" full icon={Car}>
                  Devenir conducteur
                </Button>
              </>
            )}
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h2 className="section-title">Mes véhicules</h2>
              <Badge tone="grey">{(profile.vehicules || []).length}</Badge>
            </div>
            {(profile.vehicules || []).length === 0 ? (
              <p className="muted small">Aucun véhicule enregistré.</p>
            ) : (
              <div className="detail-list">
                {(profile.vehicules || []).map((vehicle) => (
                  <div key={vehicle.id} className="detail-list-item">
                    <Car size={16} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong>{vehicle.marque} {vehicle.modele}</strong>
                      <span>{vehicle.matricule} · {vehicle.nombre_places} places</span>
                    </div>
                    <StatusBadge status={vehicle.statut_verification} />
                  </div>
                ))}
              </div>
            )}
            {isDriver ? (
              <Button to="/conducteur/vehicules" variant="outline" full style={{ marginTop: 12 }}>
                Gérer mes véhicules
              </Button>
            ) : null}
          </Card>

          <Card className="card-pad">
            <h2 className="section-title">Préférences</h2>
            <div className="detail-list" style={{ marginTop: 8 }}>
              <div className="detail-list-item">
                <UserRound size={16} />
                <div>
                  <strong>Catégorie</strong>
                  <span>{statusLabels[profile.categorie] || profile.categorie}</span>
                </div>
              </div>
              <div className="detail-list-item">
                <Phone size={16} />
                <div>
                  <strong>Téléphone</strong>
                  <span>{profile.telephone || 'Non renseigné'}</span>
                </div>
              </div>
              <div className="detail-list-item">
                <KeyRound size={16} />
                <div>
                  <strong>Identifiant membre</strong>
                  <span>{profile.identifiant_membre || 'Non renseigné'}</span>
                </div>
              </div>
              <div className="detail-list-item">
                <ShieldCheck size={16} />
                <div>
                  <strong>Note moyenne</strong>
                  <span>{Number(profile.note_moyenne || 0).toFixed(1)} / 5</span>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => { setDeleteOpen(false); setDeleteError(null) }}
        title="Supprimer définitivement mon compte"
        subtitle="Cette action ne peut pas être annulée."
        size="sm"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>Conserver mon compte</Button>
            <Button type="submit" form="delete-account-form" variant="danger" loading={deleting} icon={Trash2}>
              Supprimer définitivement
            </Button>
          </>
        )}
      >
        <form id="delete-account-form" className="stack" onSubmit={deleteAccount}>
          {deleteError ? <Alert tone="danger" title="Suppression impossible">{deleteError}</Alert> : null}
          <Alert tone="danger" icon={AlertTriangle}>
            Toutes vos réservations, évaluations et trajets seront définitivement perdus.
          </Alert>
          <Input
            label="Mot de passe"
            name="password"
            type="password"
            autoComplete="current-password"
            value={deleteForm.password}
            onChange={(event) => setDeleteForm((current) => ({ ...current, password: event.target.value }))}
            required
          />
          <Input
            label="Saisissez SUPPRIMER pour confirmer"
            name="confirmation"
            value={deleteForm.confirmation}
            onChange={(event) => setDeleteForm((current) => ({ ...current, confirmation: event.target.value }))}
            placeholder="SUPPRIMER"
            required
          />
        </form>
      </Modal>
    </>
  )
}
