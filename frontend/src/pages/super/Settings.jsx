import { useEffect, useState } from 'react'
import {
  AlertTriangle, Globe2, Mail, Phone, Save, Settings as SettingsIcon, ShieldCheck, Wrench,
} from 'lucide-react'
import {
  Alert, Button, Card, Input, PageLoader, Select, Switch,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'

const EMPTY = {
  platform_name: '',
  contact_email: '',
  support_phone: '',
  default_locale: 'fr',
  maintenance_mode: '0',
  allow_registration: '1',
  max_vehicle_photo_mb: '5',
}

export default function SuperSettings() {
  useDocumentTitle('Paramètres')
  const { toast } = useToast()
  const { data, loading, error, refetch } = useFetch('/admin/settings')

  const [form, setForm] = useState(EMPTY)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (data) {
      setForm({
        platform_name: data.platform_name || '',
        contact_email: data.contact_email || '',
        support_phone: data.support_phone || '',
        default_locale: data.default_locale || 'fr',
        maintenance_mode: String(data.maintenance_mode ?? '0'),
        allow_registration: String(data.allow_registration ?? '1'),
        max_vehicle_photo_mb: String(data.max_vehicle_photo_mb ?? '5'),
      })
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
    setSaving(true)
    try {
      await api.put('/admin/settings', {
        platform_name: form.platform_name.trim(),
        contact_email: form.contact_email.trim(),
        support_phone: form.support_phone.trim() || null,
        default_locale: form.default_locale,
        maintenance_mode: form.maintenance_mode,
        allow_registration: form.allow_registration,
        max_vehicle_photo_mb: Number(form.max_vehicle_photo_mb),
      })
      toast('Paramètres de la plateforme enregistrés.')
      refetch()
    } catch (err) {
      setFieldErrors(err.fields || {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading && !data) return <PageLoader label="Chargement des paramètres…" />

  if (error && !data) {
    return (
      <>
        <PageHeader title="Paramètres" />
        <div className="error-box">
          <strong>Impossible de charger les paramètres</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Paramètres de la plateforme"
        text="Configurez l’identité, la langue et les règles globales de DINI M3AK."
      />

      <div className="alert alert-warning" style={{ marginBottom: 18 }}>
        <Wrench size={19} />
        <div>
          <strong>Paramètres critiques</strong>
          <div>Le mode maintenance et la désactivation des inscriptions affectent immédiatement tous les utilisateurs.</div>
        </div>
      </div>

      {formError ? <Alert tone="danger" title="Enregistrement impossible">{formError}</Alert> : null}

      <form className="detail-layout" onSubmit={submit}>
        <div className="detail-main">
          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 14 }}>
              <span className="stat-icon tone-dark"><SettingsIcon size={19} /></span>
              <div>
                <h2 className="section-title" style={{ margin: 0 }}>Identité de la plateforme</h2>
                <p className="muted small">Ces informations sont affichées sur le site public et dans les e-mails.</p>
              </div>
            </div>
            <div className="form-row">
              <Input
                label="Nom de la plateforme"
                name="platform_name"
                value={form.platform_name}
                onChange={(event) => update('platform_name', event.target.value)}
                error={fieldErrors.platform_name}
                required
              />
              <Select
                label="Langue par défaut"
                name="default_locale"
                value={form.default_locale}
                onChange={(event) => update('default_locale', event.target.value)}
                error={fieldErrors.default_locale}
              >
                <option value="fr">Français</option>
                <option value="ar">العربية</option>
              </Select>
            </div>
            <div className="form-row">
              <Input
                label="E-mail de contact"
                name="contact_email"
                type="email"
                icon={Mail}
                value={form.contact_email}
                onChange={(event) => update('contact_email', event.target.value)}
                error={fieldErrors.contact_email}
                required
              />
              <Input
                label="Téléphone du support"
                name="support_phone"
                icon={Phone}
                value={form.support_phone}
                onChange={(event) => update('support_phone', event.target.value)}
                error={fieldErrors.support_phone}
                placeholder="Facultatif"
              />
            </div>
            <Input
              label="Taille maximale des photos de véhicule (Mo)"
              name="max_vehicle_photo_mb"
              type="number"
              min={1}
              max={10}
              value={form.max_vehicle_photo_mb}
              onChange={(event) => update('max_vehicle_photo_mb', event.target.value)}
              error={fieldErrors.max_vehicle_photo_mb}
              hint="Entre 1 et 10 Mo."
            />
          </Card>

          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 14 }}>
              <span className="stat-icon tone-blue"><ShieldCheck size={19} /></span>
              <div>
                <h2 className="section-title" style={{ margin: 0 }}>Règles d’accès</h2>
                <p className="muted small">Contrôlez l’ouverture de la plateforme aux nouveaux comptes.</p>
              </div>
            </div>
            <div className="stack">
              <div className="row-between">
                <div>
                  <strong>Inscriptions ouvertes</strong>
                  <p className="muted small">Autoriser la création de nouveaux comptes membres.</p>
                </div>
                <Switch
                  checked={form.allow_registration === '1'}
                  onChange={(event) => update('allow_registration', event.target.checked ? '1' : '0')}
                  label={form.allow_registration === '1' ? 'Activées' : 'Fermées'}
                />
              </div>
              <div className="row-between">
                <div>
                  <strong>Mode maintenance</strong>
                  <p className="muted small">Fermer temporairement l’accès pour effectuer une intervention.</p>
                </div>
                <Switch
                  checked={form.maintenance_mode === '1'}
                  onChange={(event) => update('maintenance_mode', event.target.checked ? '1' : '0')}
                  label={form.maintenance_mode === '1' ? 'Activé' : 'Désactivé'}
                />
              </div>
            </div>
          </Card>

          <div className="row-between">
            <span className="muted tiny">Les modifications sont journalisées dans l’audit global.</span>
            <Button type="submit" icon={Save} loading={saving}>Enregistrer les paramètres</Button>
          </div>
        </div>

        <div className="detail-side">
          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 8 }}>
              <Globe2 size={17} />
              <h2 className="section-title" style={{ margin: 0 }}>Langue et RTL</h2>
            </div>
            <p className="muted small">
              La langue par défaut s’applique aux nouveaux visiteurs. La version arabe active
              automatiquement l’affichage de droite à gauche sur les pages publiques.
            </p>
          </Card>

          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 8 }}>
              <AlertTriangle size={17} />
              <h2 className="section-title" style={{ margin: 0 }}>Maintenance</h2>
            </div>
            <p className="muted small">
              Activez le mode maintenance pendant les mises à jour. Les administrateurs conservent
              l’accès pour surveiller la plateforme.
            </p>
          </Card>
        </div>
      </form>
    </>
  )
}
