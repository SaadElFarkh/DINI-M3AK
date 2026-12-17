import { useState } from 'react'
import { Megaphone, Send, Users } from 'lucide-react'
import {
  Alert, Button, Card, Input, Select, Textarea,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import InstitutionScopeSelect from '../../components/InstitutionScopeSelect'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { audienceOptions } from '../../utils/labels'

export default function AdminAnnouncements() {
  useDocumentTitle('Annonces')
  const { isAdmin } = useAuth()
  const { toast } = useToast()
  const [institution, setInstitution] = useState('')
  const [form, setForm] = useState({ titre: '', message: '', audience: 'ALL' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(null)

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: undefined }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setError(null)
    setSent(null)
    setFieldErrors({})

    const errors = {}
    if (form.titre.trim().length < 3) errors.titre = 'Un titre de 3 caractères minimum est requis.'
    if (form.message.trim().length < 5) errors.message = 'Un message de 5 caractères minimum est requis.'
    if (isAdmin && !institution) {
      setError('Choisissez l’établissement destinataire de l’annonce.')
      return
    }
    if (Object.keys(errors).length) {
      setFieldErrors(errors)
      return
    }

    setSending(true)
    try {
      const payload = {
        titre: form.titre.trim(),
        message: form.message.trim(),
        audience: form.audience,
      }
      if (isAdmin) payload.institution_id = Number(institution)
      const response = await api.post('/admin/announcements', payload)
      const count = response?.sent ?? 0
      setSent(count)
      toast(`Annonce envoyée à ${count} membre(s).`)
      setForm({ titre: '', message: '', audience: 'ALL' })
    } catch (err) {
      setFieldErrors(err.fields || {})
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Annonces"
        text="Diffusez un message à votre communauté via les notifications de la plateforme."
      />

      {error ? <Alert tone="danger" title="Envoi impossible">{error}</Alert> : null}
      {sent !== null ? (
        <Alert tone="success" title="Annonce envoyée">
          Le message a été transmis à {sent} destinataire(s) actif(s). Il est consultable dans leurs notifications.
        </Alert>
      ) : null}

      <div className="detail-layout">
        <div className="detail-main">
          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 16 }}>
              <span className="stat-icon tone-dark"><Megaphone size={19} /></span>
              <div>
                <h2 className="section-title" style={{ margin: 0 }}>Rédiger une annonce</h2>
                <p className="muted small">Les destinataires reçoivent une notification immédiate.</p>
              </div>
            </div>

            <form className="stack" onSubmit={submit}>
              {isAdmin ? (
                <InstitutionScopeSelect
                  value={institution}
                  onChange={setInstitution}
                  allowAll={false}
                  label="Établissement destinataire"
                />
              ) : null}
              <Input
                label="Titre"
                name="titre"
                maxLength={150}
                placeholder="Ex. Nouveaux horaires de navette"
                value={form.titre}
                onChange={(event) => update('titre', event.target.value)}
                error={fieldErrors.titre}
                required
              />
              <Textarea
                label="Message"
                name="message"
                rows={5}
                maxLength={500}
                placeholder="Écrivez votre annonce…"
                value={form.message}
                onChange={(event) => update('message', event.target.value)}
                error={fieldErrors.message}
                hint={`${form.message.length}/500 caractères.`}
                required
              />
              <Select
                label="Audience"
                name="audience"
                value={form.audience}
                onChange={(event) => update('audience', event.target.value)}
                required
              >
                {audienceOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </Select>
              <div className="row-between">
                <span className="muted tiny">Une notification est créée pour chaque destinataire actif.</span>
                <Button type="submit" icon={Send} loading={sending}>Envoyer l’annonce</Button>
              </div>
            </form>
          </Card>
        </div>

        <div className="detail-side">
          <Card className="card-pad">
            <h2 className="section-title">Aperçu</h2>
            <div className="message-card" style={{ marginTop: 12 }}>
              <div className="message-head">
                <span className="audit-icon"><Megaphone size={15} /></span>
                <div>
                  <strong>{form.titre.trim() || 'Titre de l’annonce'}</strong>
                  <span>
                    {audienceOptions.find((option) => option.value === form.audience)?.label}
                  </span>
                </div>
              </div>
              <p className="muted small" style={{ marginTop: 8, whiteSpace: 'pre-line' }}>
                {form.message.trim() || 'Le contenu de votre annonce apparaîtra ici.'}
              </p>
            </div>
          </Card>

          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 8 }}>
              <Users size={17} />
              <h2 className="section-title" style={{ margin: 0 }}>Bonnes pratiques</h2>
            </div>
            <ul className="prose small" style={{ paddingInlineStart: 18, lineHeight: 1.7 }}>
              <li>Restez concis : une idée principale par annonce.</li>
              <li>Précisez les dates et les actions attendues.</li>
              <li>Évitez les informations personnelles sensibles.</li>
              <li>Ciblez les conducteurs lorsque le message les concerne.</li>
            </ul>
          </Card>
        </div>
      </div>
    </>
  )
}
