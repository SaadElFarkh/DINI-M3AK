import { useState } from 'react'
import {
  ArrowRight, BadgeCheck, Car, CheckCircle2, Clock3, FileCheck2, ShieldCheck, Users, XCircle,
} from 'lucide-react'
import {
  Alert, Badge, Button, Card, PageLoader, StatusBadge, Textarea,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useFetch } from '../../hooks/useFetch'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDateTime } from '../../utils/format'

export default function BecomeDriver() {
  useDocumentTitle('Devenir conducteur')
  const { refresh } = useAuth()
  const { toast } = useToast()
  const { data: profile, loading, error, refetch } = useFetch('/profile')

  const [motivation, setMotivation] = useState('')
  const [motivationError, setMotivationError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading && !profile) return <PageLoader label="Chargement de votre demande…" />

  if (error && !profile) {
    return (
      <>
        <PageHeader title="Devenir conducteur" />
        <div className="error-box">
          <strong>Impossible de charger votre profil</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      </>
    )
  }

  if (!profile) return null

  const driverProfile = profile.driver_profile
  const isVerified = profile.is_driver_verified || driverProfile?.statut === 'VERIFIED'
  const underReview = driverProfile?.statut === 'UNDER_REVIEW'
  const rejected = driverProfile?.statut === 'REJECTED'

  const submit = async (event) => {
    event.preventDefault()
    if (motivation.trim().length > 500) {
      setMotivationError('500 caractères maximum.')
      return
    }
    setSubmitting(true)
    setMotivationError('')
    try {
      await api.post('/profile/driver-application', { motivation: motivation.trim() || null })
      toast('Votre demande a été transmise à votre établissement.')
      setMotivation('')
      await Promise.all([refetch(), refresh()])
    } catch (err) {
      if (err.fields?.motivation) setMotivationError(err.fields.motivation)
      toast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Devenir conducteur"
        text="Partagez vos trajets avec les membres de votre établissement, en toute confiance."
        actions={isVerified ? <Button to="/conducteur" icon={Car}>Espace conducteur</Button> : null}
      />

      {isVerified ? (
        <Card className="card-pad">
          <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
            <span className="stat-icon tone-green" style={{ width: 54, height: 54 }}>
              <BadgeCheck size={26} />
            </span>
            <div style={{ flex: 1 }}>
              <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                <h2 className="section-title">Vous êtes conducteur vérifié</h2>
                <Badge tone="green" dot>Vérifié</Badge>
              </div>
              <p className="muted small" style={{ marginTop: 6 }}>
                Votre établissement a validé votre profil. Ajoutez un véhicule vérifié puis publiez votre premier trajet.
              </p>
              <div className="row-wrap" style={{ marginTop: 14 }}>
                <Button to="/conducteur/trajets/nouveau" icon={Car}>Publier un trajet</Button>
                <Button to="/conducteur/vehicules" variant="outline">Gérer mes véhicules</Button>
                <Button to="/conducteur" variant="ghost" iconRight={ArrowRight}>Tableau de bord conducteur</Button>
              </div>
              {driverProfile?.verified_at ? (
                <p className="muted tiny" style={{ marginTop: 10 }}>
                  Vérifié le {formatDateTime(driverProfile.verified_at)}
                </p>
              ) : null}
            </div>
          </div>
        </Card>
      ) : (
        <div className="split">
          <div className="stack">
            {underReview ? (
              <Alert tone="warning" title="Votre demande est en cours d’examen" icon={Clock3}>
                L’administration de {profile.institution?.nom || 'votre établissement'} étudie votre demande.
                Vous recevrez une notification dès qu’une décision sera prise.
              </Alert>
            ) : null}

            {rejected ? (
              <Alert tone="danger" title="Votre demande précédente a été refusée" icon={XCircle}>
                {driverProfile.motif_rejet || 'Aucun motif n’a été précisé. Contactez votre établissement pour plus d’informations.'}
              </Alert>
            ) : null}

            <Card className="card-pad">
              <div className="row-between" style={{ marginBottom: 14 }}>
                <div>
                  <h2 className="section-title">
                    {underReview ? 'Demande envoyée' : rejected ? 'Soumettre une nouvelle demande' : 'Votre demande'}
                  </h2>
                  <p className="muted small">
                    Votre établissement vérifie chaque demande avant d’activer le statut conducteur.
                  </p>
                </div>
                {driverProfile ? <StatusBadge status={driverProfile.statut} /> : null}
              </div>

              {underReview ? (
                <div className="timeline">
                  <div className="timeline-item">
                    <span className="timeline-icon"><CheckCircle2 size={15} /></span>
                    <div className="timeline-body">
                      <strong>Demande reçue</strong>
                      <span>{driverProfile.submitted_at ? formatDateTime(driverProfile.submitted_at) : 'Récemment'}</span>
                    </div>
                  </div>
                  <div className="timeline-item">
                    <span className="timeline-icon"><Clock3 size={15} /></span>
                    <div className="timeline-body">
                      <strong>Examen par votre établissement</strong>
                      <span>Délai indicatif : 48 à 72 heures ouvrées.</span>
                    </div>
                  </div>
                  <div className="timeline-item">
                    <span className="timeline-icon"><BadgeCheck size={15} /></span>
                    <div className="timeline-body">
                      <strong>Activation du statut conducteur</strong>
                      <span>Vous serez notifié par e-mail et dans votre espace.</span>
                    </div>
                  </div>
                </div>
              ) : (
                <form className="stack" onSubmit={submit}>
                  <Textarea
                    label="Motivation (facultatif)"
                    name="motivation"
                    rows={5}
                    maxLength={500}
                    placeholder="Présentez votre expérience, vos trajets habituels, votre véhicule…"
                    value={motivation}
                    onChange={(event) => {
                      setMotivation(event.target.value)
                      setMotivationError('')
                    }}
                    error={motivationError}
                    hint="500 caractères maximum. Cette information aide votre établissement à traiter la demande."
                  />

                  <Alert tone="info" icon={ShieldCheck}>
                    En envoyant cette demande, vous confirmez respecter la charte de covoiturage et
                    fournir des informations exactes. Votre établissement peut vous contacter pour vérification.
                  </Alert>

                  <div className="row-between">
                    <span className="muted tiny">
                      Aucun document n’est requis à cette étape.
                    </span>
                    <Button type="submit" loading={submitting} icon={Car}>
                      {rejected ? 'Renvoyer ma demande' : 'Envoyer ma demande'}
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          </div>

          <div className="stack">
            <Card className="card-pad">
              <h2 className="section-title">Les conditions</h2>
              <ul className="security-list" style={{ marginTop: 14 }}>
                <li><CheckCircle2 size={16} /><span>Être membre actif d’un établissement partenaire.</span></li>
                <li><FileCheck2 size={16} /><span>Disposer d’un permis de conduire valide.</span></li>
                <li><Car size={16} /><span>Enregistrer un véhicule assuré et en bon état.</span></li>
                <li><ShieldCheck size={16} /><span>Accepter la charte de sécurité et de courtoisie.</span></li>
                <li><Users size={16} /><span>Respecter les places proposées et les horaires annoncés.</span></li>
              </ul>
            </Card>

            <Card className="card-pad">
              <h2 className="section-title">Comment ça se passe</h2>
              <div className="steps-list" style={{ marginTop: 12 }}>
                <div className="step-row">
                  <span className="step-num">1</span>
                  <div>
                    <h3>Demande</h3>
                    <p>Vous envoyez votre motivation depuis cette page.</p>
                  </div>
                </div>
                <div className="step-row">
                  <span className="step-num">2</span>
                  <div>
                    <h3>Vérification</h3>
                    <p>L’administration de votre établissement examine votre profil.</p>
                  </div>
                </div>
                <div className="step-row">
                  <span className="step-num">3</span>
                  <div>
                    <h3>Véhicule</h3>
                    <p>Vous ajoutez un véhicule, qui sera également vérifié.</p>
                  </div>
                </div>
                <div className="step-row">
                  <span className="step-num">4</span>
                  <div>
                    <h3>Premier trajet</h3>
                    <p>Publiez un trajet et gérez les demandes de réservation.</p>
                  </div>
                </div>
              </div>
            </Card>

            <Card className="card-pad">
              <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
                <span className="stat-icon tone-dark"><ShieldCheck size={20} /></span>
                <div>
                  <h3 style={{ fontSize: 15 }}>Vos données restent protégées</h3>
                  <p className="muted small" style={{ marginTop: 4 }}>
                    Votre téléphone et votre immatriculation ne sont communiqués qu’aux passagers dont la réservation est acceptée.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
