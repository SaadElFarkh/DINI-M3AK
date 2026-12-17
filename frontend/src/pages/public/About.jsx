import { ArrowRight, HeartHandshake, Leaf, ShieldCheck, Users } from 'lucide-react'
import { PageHero } from '../../layouts/PublicLayout'
import { Button, SectionHeading } from '../../components/ui'
import { useFetch } from '../../hooks/useFetch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useAuth } from '../../context/AuthContext'

export default function About() {
  useDocumentTitle('À propos')
  const { user, homePath } = useAuth()
  const { data: stats } = useFetch('/public/stats')

  return (
    <>
      <PageHero
        eyebrow="À propos"
        title="Rapprocher les campus, une place à la fois."
        text="DINI M3AK est né d’un constat simple : sur un même campus, des centaines de personnes font chaque jour le même trajet, souvent seules dans leur voiture. Nous avons construit une plateforme de covoiturage pensée pour les établissements marocains, avec la confiance et la sécurité comme point de départ."
      />

      <section className="section">
        <div className="container">
          <div className="split">
            <div>
              <span className="eyebrow">Notre mission</span>
              <h2 style={{ marginTop: 10 }}>Moins de voitures. Plus de liens.</h2>
              <p className="muted" style={{ marginTop: 14, lineHeight: 1.8 }}>
                DINI M3AK met en relation les membres d’un même établissement pour partager des trajets
                quotidiens ou ponctuels. La plateforme ne remplace pas les règles du campus : elle les
                prolonge. Chaque inscription, chaque profil conducteur et chaque véhicule passe par
                l’administration de l’établissement.
              </p>
              <p className="muted" style={{ marginTop: 12, lineHeight: 1.8 }}>
                Notre objectif est double : réduire l’empreinte des déplacements et recréer du lien
                entre étudiants, personnels et administrations. Un trajet partagé, c’est aussi une
                conversation, un service rendu, une communauté qui se connaît mieux.
              </p>
              <div className="row-wrap" style={{ marginTop: 24 }}>
                <Button to={user ? homePath : '/inscription'} icon={ArrowRight}>
                  {user ? 'Ouvrir mon espace' : 'Rejoindre la communauté'}
                </Button>
                <Button to="/etablissements" variant="outline">Voir les campus partenaires</Button>
              </div>
            </div>
            <div className="testimonial-visual">
              <div className="testimonial-card">
                <span className="eyebrow">DINI M3AK en chiffres</span>
                <div className="about-numbers" style={{ marginTop: 18, gridTemplateColumns: '1fr 1fr' }}>
                  <div className="about-number">
                    <strong>{stats?.membres ?? '—'}</strong>
                    <span>membres actifs</span>
                  </div>
                  <div className="about-number">
                    <strong>{stats?.etablissements ?? '—'}</strong>
                    <span>établissements</span>
                  </div>
                  <div className="about-number">
                    <strong>{stats?.trajets_termines ?? '—'}</strong>
                    <span>trajets terminés</span>
                  </div>
                  <div className="about-number">
                    <strong>{stats?.co2_evite_kg ?? '—'}</strong>
                    <span>kg de CO₂ évités</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-cream">
        <div className="container">
          <SectionHeading
            eyebrow="Nos valeurs"
            title="Ce qui guide chaque décision"
            text="La plateforme est conçue autour de quatre principes simples."
          />
          <div className="about-values">
            <article className="about-value">
              <span className="feature-icon"><ShieldCheck size={21} /></span>
              <h3>Confiance vérifiée</h3>
              <p>Un compte rattaché à un établissement, des conducteurs validés, des véhicules contrôlés. Pas de profil anonyme.</p>
            </article>
            <article className="about-value">
              <span className="feature-icon"><Users size={21} /></span>
              <h3>Communauté locale</h3>
              <p>Les trajets restent à l’échelle d’un campus. Les membres se reconnaissent, les signalements sont traités localement.</p>
            </article>
            <article className="about-value">
              <span className="feature-icon"><Leaf size={21} /></span>
              <h3>Impact concret</h3>
              <p>Chaque place partagée retire une voiture potentielle de la route. L’impact est mesuré et affiché sur la plateforme.</p>
            </article>
            <article className="about-value">
              <span className="feature-icon"><HeartHandshake size={21} /></span>
              <h3>Simplicité solidaire</h3>
              <p>Pas de frais de plateforme, pas de commission. Le prix est fixé par le conducteur et réglé directement.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="split-even">
            <div className="panel">
              <div className="panel-head"><h2>Pour les membres</h2></div>
              <div className="panel-body">
                <p className="prose">
                  Réservez une place auprès d’un conducteur de votre établissement, suivez l’état de
                  votre demande, échangez après acceptation et évaluez votre trajet. Vous gardez la
                  maîtrise de vos annulations et de vos données.
                </p>
              </div>
            </div>
            <div className="panel">
              <div className="panel-head"><h2>Pour les établissements</h2></div>
              <div className="panel-body">
                <p className="prose">
                  Chaque campus dispose d’un espace d’administration : validation des inscriptions,
                  vérification des conducteurs et véhicules, suivi des trajets, traitement des
                  signalements, modération des avis et journal d’audit.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-sm">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>Construisons ensemble la mobilité du campus.</h2>
              <p>Étudiant, personnel ou responsable d’établissement : il y a une place pour vous.</p>
            </div>
            <div className="cta-actions">
              <Button to={user ? homePath : '/inscription'} size="lg">
                {user ? 'Mon espace' : 'Créer un compte'}
              </Button>
              <Button to="/contact" variant="light" size="lg">Nous écrire</Button>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
