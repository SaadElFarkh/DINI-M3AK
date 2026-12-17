import { useEffect, useState } from 'react'
import {
  Building2, Car, MapPin, Save, Send, Ticket, UserCog, Users,
} from 'lucide-react'
import {
  Alert, Button, Card, Input, PageLoader, Select, StatCard, Textarea,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import InstitutionScopeSelect from '../../components/InstitutionScopeSelect'
import { useFetch } from '../../hooks/useFetch'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'

const EMPTY = {
  nom: '',
  adresse: '',
  ville: '',
  description: '',
  email_domaine: '',
  statut: 'ACTIVE',
}

export default function AdminInstitution() {
  useDocumentTitle('Mon établissement')
  const { isAdmin } = useAuth()
  const { toast } = useToast()
  const [selected, setSelected] = useState('')
  const url = isAdmin
    ? (selected ? `/admin/institution?institution_id=${selected}` : null)
    : '/admin/institution'
  const { data, loading, error, refetch } = useFetch(url, [url])

  const [form, setForm] = useState(EMPTY)
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  useEffect(() => {
    if (data) {
      setForm({
        nom: data.nom || '',
        adresse: data.adresse || '',
        ville: data.ville || '',
        description: data.description || '',
        email_domaine: data.email_domaine || '',
        statut: data.statut || 'ACTIVE',
      })
      setFieldErrors({})
      setFormError(null)
    }
  }, [data])

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: undefined }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setFormError(null)
    setFieldErrors({})
    if (form.nom.trim().length < 2) {
      setFieldErrors({ nom: 'Indiquez le nom de l’établissement.' })
      return
    }
    if (!form.adresse.trim() || !form.ville.trim()) {
      setFieldErrors({
        adresse: !form.adresse.trim() ? 'Indiquez l’adresse.' : undefined,
        ville: !form.ville.trim() ? 'Indiquez la ville.' : undefined,
      })
      return
    }
    setSaving(true)
    const payload = {
      nom: form.nom.trim(),
      adresse: form.adresse.trim(),
      ville: form.ville.trim(),
      description: form.description.trim() || null,
      email_domaine: form.email_domaine.trim() || null,
    }
    if (isAdmin) {
      payload.statut = form.statut
      payload.institution_id = Number(selected)
    }
    try {
      await api.put('/admin/institution', payload)
      toast('Informations de l’établissement mises à jour.')
      refetch()
    } catch (err) {
      setFieldErrors(err.fields || {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (isAdmin && !selected) {
    return (
      <>
        <PageHeader
          title="Établissement"
          text="En tant que super administrateur, choisissez l’établissement à consulter ou modifier."
        />
        <Card className="card-pad">
          <div className="row" style={{ gap: 12, marginBottom: 16 }}>
            <span className="stat-icon tone-dark"><Building2 size={20} /></span>
            <div>
              <h2 className="section-title" style={{ margin: 0 }}>Sélectionner un établissement</h2>
              <p className="muted small">La fiche et les statistiques s’afficheront après sélection.</p>
            </div>
          </div>
          <InstitutionScopeSelect
            value={selected}
            onChange={setSelected}
            allowAll={false}
            label="Établissement à gérer"
          />
          <p className="muted tiny" style={{ marginTop: 12 }}>
            Vous pouvez aussi gérer les établissements depuis <a href="/admin/etablissements">la page dédiée</a>.
          </p>
        </Card>
      </>
    )
  }

  if (loading && !data) return <PageLoader label="Chargement de l’établissement…" />

  if (error) {
    return (
      <>
        <PageHeader title="Établissement" />
        <div className="error-box">
          <strong>Impossible de charger l’établissement</strong>
          <span>{error.message}</span>
          {isAdmin ? (
            <InstitutionScopeSelect value={selected} onChange={setSelected} allowAll={false} label="Changer d’établissement" />
          ) : (
            <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
          )}
        </div>
      </>
    )
  }

  if (!data) return null
  const stats = data.stats || {}

  return (
    <>
      <PageHeader
        title={data.nom}
        text={`${data.ville}${data.email_domaine ? ` · ${data.email_domaine}` : ''}`}
        actions={isAdmin ? (
          <InstitutionScopeSelect value={selected} onChange={setSelected} allowAll={false} label="Changer d’établissement" />
        ) : null}
      />

      <div className="stat-grid">
        <StatCard label="Membres" value={stats.membres || 0} icon={Users} tone="lime" hint={`${stats.en_attente || 0} en attente`} />
        <StatCard label="Conducteurs" value={stats.conducteurs || 0} icon={UserCog} tone="dark" hint={`${stats.employes || 0} employé(s)`} />
        <StatCard label="Trajets" value={stats.trajets || 0} icon={Car} tone="blue" hint={`${stats.trajets_termines || 0} terminé(s)`} />
        <StatCard label="Réservations" value={stats.reservations || 0} icon={Ticket} tone="amber" hint={`${stats.signalements || 0} signalement(s) ouvert(s)`} />
      </div>

      {formError ? <Alert tone="danger" title="Enregistrement impossible">{formError}</Alert> : null}

      <form className="detail-layout" onSubmit={submit}>
        <div className="detail-main">
          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 14 }}>
              <span className="stat-icon tone-dark"><Building2 size={19} /></span>
              <div>
                <h2 className="section-title" style={{ margin: 0 }}>Informations générales</h2>
                <p className="muted small">Ces informations sont visibles sur la page publique des établissements.</p>
              </div>
            </div>
            <div className="form-row">
              <Input
                label="Nom de l’établissement"
                name="nom"
                value={form.nom}
                onChange={(event) => update('nom', event.target.value)}
                error={fieldErrors.nom}
                required
              />
              <Input
                label="Ville"
                name="ville"
                value={form.ville}
                onChange={(event) => update('ville', event.target.value)}
                error={fieldErrors.ville}
                icon={MapPin}
                required
              />
            </div>
            <Input
              label="Adresse"
              name="adresse"
              value={form.adresse}
              onChange={(event) => update('adresse', event.target.value)}
              error={fieldErrors.adresse}
              required
            />
            <div className="form-row">
              <Input
                label="Domaine e-mail"
                name="email_domaine"
                value={form.email_domaine}
                onChange={(event) => update('email_domaine', event.target.value)}
                error={fieldErrors.email_domaine}
                placeholder="@etablissement.ma"
                hint="Utilisé pour restreindre les inscriptions à votre communauté."
              />
              {isAdmin ? (
                <Select
                  label="Statut"
                  name="statut"
                  value={form.statut}
                  onChange={(event) => update('statut', event.target.value)}
                >
                  <option value="ACTIVE">Actif</option>
                  <option value="INACTIVE">Inactif</option>
                </Select>
              ) : (
                <div className="field">
                  <span className="field-label">Statut</span>
                  <div className="res-banner" style={{ marginTop: 8 }}>
                    {data.statut === 'ACTIVE' ? 'Établissement actif' : 'Établissement inactif'}
                  </div>
                </div>
              )}
            </div>
            <Textarea
              label="Description"
              name="description"
              rows={4}
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
              error={fieldErrors.description}
              placeholder="Présentez brièvement votre établissement…"
            />
            <div className="row-between" style={{ marginTop: 8 }}>
              <span className="muted tiny">Créé le {data.created_at ? new Date(data.created_at).toLocaleDateString('fr-FR') : '—'}</span>
              <Button type="submit" icon={Save} loading={saving}>Enregistrer les modifications</Button>
            </div>
          </Card>
        </div>

        <div className="detail-side">
          <Card className="card-pad">
            <h2 className="section-title">Communauté</h2>
            <div className="detail-list" style={{ marginTop: 10 }}>
              <div className="detail-list-item">
                <Users size={16} />
                <div><strong>{stats.etudiants || 0} étudiant(s)</strong><span>Comptes rattachés</span></div>
              </div>
              <div className="detail-list-item">
                <UserCog size={16} />
                <div><strong>{stats.employes || 0} employé(s)</strong><span>Personnel</span></div>
              </div>
              <div className="detail-list-item">
                <Ticket size={16} />
                <div><strong>{stats.reservations || 0} réservation(s)</strong><span>Depuis la création</span></div>
              </div>
            </div>
          </Card>

          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 10 }}>
              <Send size={17} />
              <h2 className="section-title" style={{ margin: 0 }}>Communiquer</h2>
            </div>
            <p className="muted small">Envoyez une annonce aux membres de votre établissement.</p>
            <Button to="/admin/annonces" variant="outline" size="sm" style={{ marginTop: 10 }}>
              Rédiger une annonce
            </Button>
          </Card>
        </div>
      </form>
    </>
  )
}
