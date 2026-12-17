import { Link } from 'react-router-dom'
import { PageHero } from '../../layouts/PublicLayout'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

const LAST_UPDATE = '10 décembre 2026'

function Privacy() {
  return (
    <>
      <p className="legal-meta">Dernière mise à jour : {LAST_UPDATE}</p>
      <h2>1. Notre engagement</h2>
      <p>
        DINI M3AK est une plateforme de covoiturage réservée aux membres des établissements partenaires.
        La protection de vos données personnelles est au cœur de notre fonctionnement : nous ne collectons
        que les informations nécessaires au service et nous ne les revendons jamais.
      </p>
      <h2>2. Données collectées</h2>
      <ul>
        <li>Identité : nom, prénom, adresse e-mail, téléphone, photo de profil.</li>
        <li>Vie scolaire ou professionnelle : établissement, catégorie, identifiant membre.</li>
        <li>Activité : trajets publiés, réservations, évaluations, signalements.</li>
        <li>Données techniques : adresse IP, journaux de connexion et jetons de session.</li>
      </ul>
      <h2>3. Finalités du traitement</h2>
      <p>
        Vos données servent à vérifier votre appartenance à un établissement, sécuriser les trajets,
        gérer les réservations, vous notifier les décisions et permettre la modération des contenus.
        Aucune donnée n’est utilisée à des fins publicitaires.
      </p>
      <h2>4. Confidentialité des coordonnées</h2>
      <p>
        Le numéro de téléphone et le matricule du conducteur ne sont communiqués au passager qu’après
        acceptation de sa réservation. Les réservations d’un trajet ne sont visibles que par son conducteur
        et par les administrateurs de l’établissement concerné.
      </p>
      <h2>5. Durée de conservation</h2>
      <p>
        Les comptes et données associées sont conservés tant que le compte est actif, puis supprimés
        sur demande. Les journaux d’audit sont conservés pour une durée limitée afin de répondre aux
        besoins de sécurité et de modération.
      </p>
      <h2>6. Vos droits</h2>
      <p>
        Vous pouvez consulter, corriger, exporter ou supprimer vos données depuis votre espace personnel.
        Pour toute question, écrivez à <a href="mailto:contact@dinim3ak.ma">contact@dinim3ak.ma</a>.
        Conformément à la loi marocaine 09-08, vous disposez d’un droit d’accès, de rectification et
        d’opposition sur vos données personnelles.
      </p>
      <h2>7. Cookies et stockage local</h2>
      <p>
        La plateforme utilise le stockage local de votre navigateur uniquement pour conserver votre
        session sécurisée et votre préférence de langue. Aucun cookie publicitaire n’est déposé.
      </p>
    </>
  )
}

function Terms() {
  return (
    <>
      <p className="legal-meta">Dernière mise à jour : {LAST_UPDATE}</p>
      <h2>1. Objet</h2>
      <p>
        Les présentes conditions générales encadrent l’utilisation de DINI M3AK, service de covoiturage
        réservé aux membres des établissements partenaires au Maroc.
      </p>
      <h2>2. Inscription et compte</h2>
      <p>
        L’inscription est réservée aux personnes rattachées à un établissement partenaire. Vous vous
        engagez à fournir des informations exactes et à ne pas partager vos identifiants. Un compte
        peut être suspendu en cas de manquement aux présentes conditions.
      </p>
      <h2>3. Rôle de la plateforme</h2>
      <p>
        DINI M3AK met en relation passagers et conducteurs au sein d’un même établissement. La plateforme
        n’organise pas matériellement les trajets et n’est pas transporteur. Le conducteur demeure
        responsable du trajet, du véhicule et du respect du code de la route.
      </p>
      <h2>4. Réservations et places</h2>
      <p>
        Une demande de réservation doit être acceptée par le conducteur. Le nombre de places est limité
        par la capacité du véhicule. Les places acceptées sont comptées en temps réel ; il est interdit
        de réserver pour un tiers non membre de la plateforme.
      </p>
      <h2>5. Conduite et sécurité</h2>
      <ul>
        <li>Le conducteur doit disposer d’un permis valide, d’un véhicule assuré et vérifié.</li>
        <li>Le port de la ceinture est obligatoire pour tous les occupants.</li>
        <li>Les comportements violents, discriminatoires ou dangereux entraînent une suspension.</li>
        <li>Tout incident peut être signalé depuis la réservation concernée.</li>
      </ul>
      <h2>6. Évaluations et modération</h2>
      <p>
        Après un trajet terminé, le passager peut évaluer le conducteur. Les avis doivent rester
        courtois et véridiques. Les administrateurs peuvent masquer un avis contraire aux règles et
        traiter les signalements.
      </p>
      <h2>7. Annulation</h2>
      <p>
        Une réservation peut être annulée tant que le trajet n’est pas parti. Un conducteur peut annuler
        un trajet en précisant un motif ; les passagers concernés sont notifiés immédiatement.
      </p>
      <h2>8. Responsabilité</h2>
      <p>
        La plateforme met en œuvre des moyens raisonnables pour vérifier les membres, conducteurs et
        véhicules, sans pouvoir garantir l’absence totale d’incident. Les utilisateurs sont invités à
        faire preuve de prudence et à signaler tout problème.
      </p>
      <h2>9. Droit applicable</h2>
      <p>
        Les présentes conditions sont régies par le droit marocain. Tout litige relève des juridictions
        compétentes de Casablanca, sous réserve des règles impératives applicables aux consommateurs.
      </p>
    </>
  )
}

export default function Legal({ kind = 'privacy' }) {
  const isPrivacy = kind === 'privacy'
  useDocumentTitle(isPrivacy ? 'Politique de confidentialité' : 'Conditions générales')
  return (
    <>
      <PageHero
        eyebrow={isPrivacy ? 'Vos données, vos droits' : 'Cadre d’utilisation'}
        title={isPrivacy ? 'Politique de confidentialité' : 'Conditions générales d’utilisation'}
        text={
          isPrivacy
            ? 'Comment DINI M3AK collecte, utilise et protège vos données personnelles.'
            : 'Les règles de confiance qui encadrent chaque trajet partagé sur la plateforme.'
        }
      />
      <section className="legal-body">
        <div className="container" style={{ maxWidth: 820 }}>
          {isPrivacy ? <Privacy /> : <Terms />}
          <div className="section-sep" />
          <p className="muted small">
            Une question sur ce document ? <Link to="/contact">Contactez notre équipe</Link>.
          </p>
        </div>
      </section>
    </>
  )
}
