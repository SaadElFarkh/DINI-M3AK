import { useState } from 'react'
import { Clock, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react'
import { PageHero } from '../../layouts/PublicLayout'
import { Alert, Button, Card, Field, Input, Select, Textarea } from '../../components/ui'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'

const SUJETS = [
  'Question sur mon compte',
  'Question sur une réservation',
  'Problème avec un trajet',
  'Devenir établissement partenaire',
  'Signaler un dysfonctionnement',
  'Autre demande',
]

export default function Contact() {
  useDocumentTitle('Contact')
  const { toast } = useToast()
  const { data: settings } = useFetch('/public/settings')
  const [form, setForm] = useState({ nom: '', email: '', sujet: SUJETS[0], message: '' })
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setSending(true)
    setErrors({})
    try {
      await api.post('/public/contact', form)
      setSent(true)
      setForm({ nom: '', email: '', sujet: SUJETS[0], message: '' })
      toast('Votre message a bien été envoyé.')
    } catch (error) {
      setErrors(error.fields || {})
      toast(error.message, 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <PageHero
        eyebrow="Nous sommes à votre écoute"
        title={<>Une question ?<br />Parlons-en.</>}
        text="Écrivez-nous : l’équipe DINI M3AK et les établissements partenaires vous répondent généralement sous 48 heures ouvrées."
      />

      <section className="section">
        <div className="container contact-layout">
          <div className="contact-info">
            <div className="contact-info-item">
              <Mail size={19} />
              <div>
                <strong>E-mail</strong>
                <span>{settings?.contact_email || 'contact@dinim3ak.ma'}</span>
              </div>
            </div>
            <div className="contact-info-item">
              <Phone size={19} />
              <div>
                <strong>Téléphone</strong>
                <span>{settings?.support_phone || '+212 5 23 00 00 00'}</span>
              </div>
            </div>
            <div className="contact-info-item">
              <MapPin size={19} />
              <div>
                <strong>Adresse</strong>
                <span>Technopark, Mohammedia, Maroc</span>
              </div>
            </div>
            <div className="contact-info-item">
              <Clock size={19} />
              <div>
                <strong>Horaires</strong>
                <span>Du lundi au vendredi, 9h00 – 17h00</span>
              </div>
            </div>
          </div>

          <Card className="card-pad">
            {sent ? (
              <div className="auth-success">
                <span className="auth-success-icon"><Send size={28} /></span>
                <h2>Message envoyé</h2>
                <p>Merci ! Votre message a été transmis à notre équipe. Une réponse vous sera adressée par e-mail.</p>
                <Button variant="outline" onClick={() => setSent(false)}>Envoyer un autre message</Button>
              </div>
            ) : (
              <>
                <div className="row" style={{ marginBottom: 8 }}>
                  <MessageCircle size={20} />
                  <h2 style={{ fontSize: 22 }}>Envoyer un message</h2>
                </div>
                <p className="muted small" style={{ marginBottom: 20 }}>
                  Tous les champs sont obligatoires. Ne partagez jamais de mot de passe.
                </p>
                {errors.non_field ? <Alert tone="danger">{errors.non_field}</Alert> : null}
                <form className="auth-form" onSubmit={submit}>
                  <div className="form-row">
                    <Input
                      label="Nom complet"
                      name="nom"
                      required
                      value={form.nom}
                      error={errors.nom}
                      onChange={(e) => update('nom', e.target.value)}
                      placeholder="Votre nom"
                    />
                    <Input
                      label="E-mail"
                      name="email"
                      type="email"
                      required
                      value={form.email}
                      error={errors.email}
                      onChange={(e) => update('email', e.target.value)}
                      placeholder="vous@exemple.ma"
                    />
                  </div>
                  <Select
                    label="Sujet"
                    name="sujet"
                    required
                    value={form.sujet}
                    error={errors.sujet}
                    onChange={(e) => update('sujet', e.target.value)}
                  >
                    {SUJETS.map((sujet) => <option key={sujet} value={sujet}>{sujet}</option>)}
                  </Select>
                  <Textarea
                    label="Message"
                    name="message"
                    required
                    rows={6}
                    value={form.message}
                    error={errors.message}
                    onChange={(e) => update('message', e.target.value)}
                    placeholder="Décrivez votre demande en quelques lignes…"
                    hint="10 caractères minimum."
                  />
                  <Button type="submit" icon={Send} loading={sending} full>Envoyer le message</Button>
                </form>
              </>
            )}
          </Card>
        </div>
      </section>

      <section className="section section-cream">
        <div className="container" style={{ maxWidth: 860 }}>
          <span className="eyebrow">Questions fréquentes</span>
          <h2 className="section-title" style={{ marginBottom: 24 }}>Vous cherchez une réponse rapide ?</h2>
          <div className="faq-list">
            <details className="faq-item">
              <summary>Comment créer un compte ?</summary>
              <p>Choisissez votre établissement sur la page d’inscription, renseignez vos informations et validez votre adresse e-mail. Si votre adresse utilise le domaine officiel de l’établissement, votre compte est activé automatiquement.</p>
            </details>
            <details className="faq-item">
              <summary>Comment réserver une place ?</summary>
              <p>Recherchez un trajet, ouvrez sa fiche puis envoyez une demande de réservation. Le conducteur reçoit votre demande et peut l’accepter. Vous êtes prévenu par notification dès qu’une décision est prise.</p>
            </details>
            <details className="faq-item">
              <summary>Puis-je réserver dans un autre établissement ?</summary>
              <p>Non. Pour garantir la sécurité et la confiance, les réservations sont limitées aux membres du même établissement que le trajet.</p>
            </details>
            <details className="faq-item">
              <summary>Comment devenir conducteur ?</summary>
              <p>Depuis votre espace passager, ouvrez « Devenir conducteur », ajoutez un véhicule puis attendez la validation de votre établissement. Une fois vérifié, vous pouvez publier vos trajets.</p>
            </details>
            <details className="faq-item">
              <summary>Que faire en cas de problème pendant un trajet ?</summary>
              <p>Depuis le détail de votre réservation, utilisez « Signaler un problème ». Votre établissement est immédiatement alerté et traite le signalement.</p>
            </details>
          </div>
        </div>
      </section>
    </>
  )
}
