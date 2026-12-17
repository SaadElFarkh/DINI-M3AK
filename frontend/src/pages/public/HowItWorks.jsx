import { Link } from 'react-router-dom'
import {
  ArrowRight, BadgeCheck, CalendarCheck, Car, CheckCircle2, ClipboardCheck,
  MessageSquare, ShieldCheck, Star, UserCheck, Users,
} from 'lucide-react'
import { PageHero } from '../../layouts/PublicLayout'
import { Button, SectionHeading } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

const steps = [
  {
    title: 'Rejoindre son établissement',
    text: 'Créez un compte avec votre adresse e-mail. Si elle correspond au domaine de votre établissement, votre compte est activé après vérification. Sinon, un administrateur valide votre inscription.',
    icon: UserCheck,
  },
  {
    title: 'Vérifier son profil',
    text: 'Renseignez votre identité et, pour les conducteurs, soumettez votre demande. L’administration vérifie le profil avant d’autoriser la publication de trajets.',
    icon: BadgeCheck,
  },
  {
    title: 'Trouver ou proposer un trajet',
    text: 'Les passagers recherchent parmi les trajets de leur établissement. Les conducteurs publient leurs trajets avec un véhicule vérifié, des horaires et un nombre de places.',
    icon: Car,
  },
  {
    title: 'Réserver et être accepté',
    text: 'La demande de réservation est envoyée au conducteur. Les places sont comptées en temps réel ; seules les réservations acceptées immobilisent une place.',
    icon: CalendarCheck,
  },
  {
    title: 'Voyager et évaluer',
    text: 'Les coordonnées sont partagées après acceptation. À la fin du trajet, le passager confirme la conformité du véhicule et peut laisser un avis.',
    icon: Star,
  },
]

const rules = [
  { title: 'Un compte par personne', text: 'Utilisez votre véritable identité et votre adresse e-mail personnelle ou institutionnelle.', icon: UserCheck },
  { title: 'Respect et ponctualité', text: 'Arrivez à l’heure au point de rendez-vous et prévenez en cas d’empêchement.', icon: CalendarCheck },
  { title: 'Transparence', text: 'Décrivez fidèlement votre véhicule et vos conditions de trajet.', icon: ShieldCheck },
  { title: 'Signalement', text: 'Tout comportement problématique peut être signalé à l’administration de l’établissement.', icon: MessageSquare },
]

export default function HowItWorks() {
  useDocumentTitle('Comment ça marche')
  const { user, homePath } = useAuth()
  return (
    <>
      <PageHero
        eyebrow="Comment ça marche"
        title="Simple pour les passagers. Cadré pour les conducteurs."
        text="DINI M3AK n’est pas une place de marché ouverte : chaque membre appartient à un établissement partenaire, et chaque étape est validée par l’administration du campus."
      />

      <section className="section">
        <div className="container">
          <div className="split">
            <div>
              <span className="eyebrow">Le parcours</span>
              <h2 style={{ marginTop: 10 }}>Cinq étapes, de l’inscription au trajet</h2>
              <div className="steps-list" style={{ marginTop: 20 }}>
                {steps.map((step, index) => {
                  const Icon = step.icon
                  return (
                    <div key={step.title} className={`step-row ${index === 0 ? 'active' : ''}`}>
                      <span className="step-num">{String(index + 1).padStart(2, '0')}</span>
                      <div>
                        <h3><Icon size={17} /> {step.title}</h3>
                        <p>{step.text}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
            <aside className="detail-side" style={{ position: 'static' }}>
              <div className="detail-price-card">
                <span>Prêt à essayer ?</span>
                <strong style={{ fontSize: 26, marginBlock: 10 }}>Votre campus<br />vous attend.</strong>
                <p style={{ fontSize: 12, marginBottom: 16 }}>
                  Inscrivez-vous avec votre adresse institutionnelle pour un accès immédiat après vérification.
                </p>
                <Button to={user ? homePath : '/inscription'} variant="dark" full icon={ArrowRight}>
                  {user ? 'Ouvrir mon espace' : 'Créer mon compte'}
                </Button>
              </div>
              <div className="panel">
                <div className="panel-head"><h3>Ce qui est vérifié</h3></div>
                <div className="panel-body stack-sm">
                  <div className="timeline-item">
                    <span className="timeline-icon"><UserCheck size={15} /></span>
                    <div className="timeline-body"><strong>Identité du membre</strong><span>Compte actif et e-mail vérifié.</span></div>
                  </div>
                  <div className="timeline-item">
                    <span className="timeline-icon"><ClipboardCheck size={15} /></span>
                    <div className="timeline-body"><strong>Profil conducteur</strong><span>Validation par l’administration.</span></div>
                  </div>
                  <div className="timeline-item">
                    <span className="timeline-icon"><Car size={15} /></span>
                    <div className="timeline-body"><strong>Véhicule</strong><span>Marque, modèle, couleur et immatriculation.</span></div>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section className="section section-cream">
        <div className="container">
          <SectionHeading
            eyebrow="Les règles d’or"
            title="Une communauté, des engagements communs"
            text="La confiance ne se décrète pas : elle se construit à chaque trajet."
          />
          <div className="grid grid-2">
            {rules.map((rule) => {
              const Icon = rule.icon
              return (
                <article key={rule.title} className="feature-card">
                  <span className="feature-icon"><Icon size={21} /></span>
                  <h3>{rule.title}</h3>
                  <p>{rule.text}</p>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="split">
            <div>
              <span className="eyebrow">Passagers</span>
              <h2 style={{ marginTop: 10 }}>Réserver une place</h2>
              <ul className="security-list" style={{ marginTop: 18 }}>
                <li><CheckCircle2 size={17} /><span>Recherchez par ville, date ou établissement.</span></li>
                <li><CheckCircle2 size={17} /><span>Envoyez une demande avec le nombre de places souhaité.</span></li>
                <li><CheckCircle2 size={17} /><span>Suivez la réponse du conducteur depuis vos réservations.</span></li>
                <li><CheckCircle2 size={17} /><span>Annulez avant le départ si nécessaire.</span></li>
                <li><CheckCircle2 size={17} /><span>Après le trajet, confirmez le véhicule et laissez un avis.</span></li>
              </ul>
              <Button to="/trajets" style={{ marginTop: 20 }} icon={ArrowRight}>Trouver un trajet</Button>
            </div>
            <div>
              <span className="eyebrow">Conducteurs</span>
              <h2 style={{ marginTop: 10 }}>Proposer un trajet</h2>
              <ul className="security-list" style={{ marginTop: 18 }}>
                <li><CheckCircle2 size={17} /><span>Demandez le statut conducteur depuis votre espace.</span></li>
                <li><CheckCircle2 size={17} /><span>Faites vérifier votre véhicule par votre établissement.</span></li>
                <li><CheckCircle2 size={17} /><span>Publiez un trajet avec itinéraire, horaire et places.</span></li>
                <li><CheckCircle2 size={17} /><span>Acceptez ou refusez les demandes reçues.</span></li>
                <li><CheckCircle2 size={17} /><span>Démarrez puis terminez le trajet pour libérer les avis.</span></li>
              </ul>
              <Button to={user ? (user.is_driver_verified ? '/conducteur/trajets/nouveau' : '/membre/devenir-conducteur') : '/inscription'} variant="outline" style={{ marginTop: 20 }} icon={Car}>
                Devenir conducteur
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-sm">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>Une question avant de commencer ?</h2>
              <p>L’équipe DINI M3AK et les administrations des campus sont là pour vous accompagner.</p>
            </div>
            <div className="cta-actions">
              <Button to="/contact" size="lg">Nous contacter</Button>
              <Link to="/etablissements" className="btn btn-light btn-lg">Voir les campus</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
