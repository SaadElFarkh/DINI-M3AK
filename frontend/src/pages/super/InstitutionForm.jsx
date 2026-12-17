import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, Info, Mail, MapPin, Save } from 'lucide-react'
import {
  Alert, Button, Card, Input, PageLoader, Select, Textarea,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useFetch } from '../../hooks/useFetch'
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

export default function SuperInstitutionForm() {
  const { id } = useParams()
  const edit = Boolean(id)
  useDocumentTitle(edit ? 'Modifier un établissement' : 'Nouvel établissement')
  const navigate = useNavigate()
  const { toast } = useToast()
  const { data, loading, error } = useFetch(edit ? `/admin/institutions/${id}` : null, [id])

  const [form, setForm] = useState(EMPTY)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (edit && data) {
      setForm({
        nom: data.nom || '',
        adresse: data.adresse || '',
        ville: data.ville || '',
        description: data.description || '',
        email_domaine: data.email_domaine || '',
        statut: data.statut || 'ACTIVE',
      })
    }
  }, [edit, data])

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: undefined }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setFormError(null)
    setFieldErrors({})

    const errors = {}
    if (form.nom.trim().length < 2) errors.nom = 'Indiquez le nom de l’établissement.'
    if (!form.adresse.trim()) errors.adresse = 'Indiquez l’adresse.'
    if (!form.ville.trim()) errors.ville = 'Indiquez la ville.'
    if (Object.keys(errors).length) {
      setFieldErrors(errors)
      return
    }

    setSaving(true)
    try {
      const payload = {
        nom: form.nom.trim(),
        adresse: form.adresse.trim(),
        ville: form.ville.trim(),
        description: form.description.trim() || null,
        email_domaine: form.email_domaine.trim() || null,
        statut: form.statut,
      }
      if (edit) {
        await api.put(`/admin/institutions/${id}`, payload)
        toast('Établissement mis à jour.')
      } else {
        await api.post('/admin/institutions', payload)
        toast('Établissement créé.')
      }
      navigate('/admin/etablissements')
    } catch (err) {
      setFieldErrors(err.fields || {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (edit && loading && !data) return <PageLoader label="Chargement de l’établissement…" />

  if (edit && error && !data) {
    return (
      <>
        <PageHeader title="Modifier l’établissement" />
        <div className="error-box">
          <strong>Établissement introuvable</strong>
          <span>{error.message}</span>
          <Button to="/admin/etablissements" variant="outline" icon={ArrowLeft}>Retour aux établissements</Button>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={edit ? 'Modifier l’établissement' : 'Nouvel établissement'}
        text={edit
          ? 'Mettez à jour les informations visibles par la communauté.'
          : 'Rattachez une nouvelle institution à la plateforme DINI M3AK.'}
        actions={<Button to="/admin/etablissements" variant="outline" icon={ArrowLeft}>Établissements</Button>}
      />

      {formError ? <Alert tone="danger" title="Enregistrement impossible">{formError}</Alert> : null}

      <form className="detail-layout" onSubmit={submit}>
        <div className="detail-main">
          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 14 }}>
              <span className="stat-icon tone-dark"><Building2 size={19} /></span>
              <div>
                <h2 className="section-title" style={{ margin: 0 }}>Identité de l’établissement</h2>
                <p className="muted small">Ces informations apparaissent sur la page publique des établissements.</p>
              </div>
            </div>
            <div className="form-row">
              <Input
                label="Nom"
                name="nom"
                placeholder="Ex. Université Hassan II de Casablanca"
                value={form.nom}
                onChange={(event) => update('nom', event.target.value)}
                error={fieldErrors.nom}
                required
              />
              <Input
                label="Ville"
                name="ville"
                icon={MapPin}
                placeholder="Ex. Casablanca"
                value={form.ville}
                onChange={(event) => update('ville', event.target.value)}
                error={fieldErrors.ville}
                required
              />
            </div>
            <Input
              label="Adresse"
              name="adresse"
              placeholder="Ex. Avenue Hassan II, Casablanca"
              value={form.adresse}
              onChange={(event) => update('adresse', event.target.value)}
              error={fieldErrors.adresse}
              required
            />
            <div className="form-row">
              <Input
                label="Domaine e-mail"
                name="email_domaine"
                icon={Mail}
                placeholder="@uh2c.ma"
                value={form.email_domaine}
                onChange={(event) => update('email_domaine', event.target.value)}
                error={fieldErrors.email_domaine}
                hint="Facultatif. Format : @etablissement.ma"
              />
              <Select
                label="Statut"
                name="statut"
                value={form.statut}
                onChange={(event) => update('statut', event.target.value)}
              >
                <option value="ACTIVE">Actif</option>
                <option value="INACTIVE">Inactif</option>
              </Select>
            </div>
            <Textarea
              label="Description"
              name="description"
              rows={5}
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
              error={fieldErrors.description}
              placeholder="Présentation de l’établissement, communauté, services…"
            />
            <div className="row-between" style={{ marginTop: 8 }}>
              <Button type="button" variant="ghost" onClick={() => navigate('/admin/etablissements')}>
                Annuler
              </Button>
              <Button type="submit" icon={Save} loading={saving}>
                {edit ? 'Enregistrer les modifications' : 'Créer l’établissement'}
              </Button>
            </div>
          </Card>
        </div>

        <div className="detail-side">
          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 10 }}>
              <Info size={17} />
              <h2 className="section-title" style={{ margin: 0 }}>Bon à savoir</h2>
            </div>
            <div className="detail-list">
              <div className="detail-list-item">
                <Mail size={16} />
                <div>
                  <strong>Domaine e-mail</strong>
                  <span>Restreint les inscriptions aux adresses de l’établissement.</span>
                </div>
              </div>
              <div className="detail-list-item">
                <Building2 size={16} />
                <div>
                  <strong>Statut</strong>
                  <span>Un établissement inactif ne peut plus être utilisé par ses membres.</span>
                </div>
              </div>
              <div className="detail-list-item">
                <MapPin size={16} />
                <div>
                  <strong>Localisation</strong>
                  <span>La ville est utilisée dans la recherche et les statistiques.</span>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </form>
    </>
  )
}
