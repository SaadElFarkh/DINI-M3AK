import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui'
import TripCard from '../../components/TripCard'
import api from '../../api/client'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../context/I18nContext'
import { useAuth } from '../../context/AuthContext'
import { todayISO } from '../../utils/format'

export default function Home() {
  useDocumentTitle()
  const { t } = useI18n()
  const { user, homePath } = useAuth()
  const navigate = useNavigate()

  // Champs du formulaire de recherche rapide
  const [depart, setDepart] = useState('')
  const [destination, setDestination] = useState('')
  const [date, setDate] = useState('')

  // Données chargées depuis l'API
  const [stats, setStats] = useState(null)
  const [trips, setTrips] = useState([])
  const [routes, setRoutes] = useState([])
  const [institutions, setInstitutions] = useState([])

  useEffect(() => {
    api.get('/public/stats').then((res) => setStats(res.data)).catch(() => {})
    api.get('/public/trips?per_page=3').then((res) => setTrips(res.data || [])).catch(() => {})
    api.get('/public/routes?limit=4').then((res) => setRoutes(res.data || [])).catch(() => {})
    api.get('/public/institutions').then((res) => setInstitutions(res.data || [])).catch(() => {})
  }, [])

  // Envoie vers la page des trajets avec les filtres choisis
  function handleSearch(event) {
    event.preventDefault()
    const params = new URLSearchParams()
    if (depart.trim()) params.set('depart', depart.trim())
    if (destination.trim()) params.set('destination', destination.trim())
    if (date) params.set('date', date)
    const query = params.toString()
    navigate(query ? `/trajets?${query}` : '/trajets')
  }

  // Le bouton "Publier un trajet" dépend du type de compte
  let publishLink = '/inscription'
  if (user && user.is_driver_verified) publishLink = '/conducteur/trajets/nouveau'
  else if (user) publishLink = '/membre/devenir-conducteur'

  return (
    <>
      {/* 1. Hero + recherche */}
      <section className="hero">
        <div className="container">
          <h1>
            <span>{t('home.title1')}</span>
            <span className="mark-lime">{t('home.title2')}</span>
          </h1>
          <p className="lead">{t('home.subtitle')}</p>

          <form className="hero-search" onSubmit={handleSearch}>
            <div className="hero-search-grid">
              <div className="field">
                <label className="field-label" htmlFor="home-depart">{t('trips.from')}</label>
                <input id="home-depart" className="input" placeholder="Ville ou campus"
                  value={depart} onChange={(e) => setDepart(e.target.value)} />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="home-destination">{t('trips.to')}</label>
                <input id="home-destination" className="input" placeholder="Ville ou campus"
                  value={destination} onChange={(e) => setDestination(e.target.value)} />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="home-date">{t('trips.date')}</label>
                <input id="home-date" type="date" className="input" min={todayISO()}
                  value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <Button type="submit">Rechercher</Button>
            </div>
          </form>

          <div className="home-stats">
            <div className="home-stat"><strong>{stats ? stats.membres : '—'}</strong><span>{t('home.stats.members')}</span></div>
            <div className="home-stat"><strong>{stats ? stats.trajets_termines : '—'}</strong><span>{t('home.stats.trips')}</span></div>
            <div className="home-stat"><strong>{stats ? stats.etablissements : '—'}</strong><span>{t('home.stats.institutions')}</span></div>
            <div className="home-stat"><strong>{stats ? stats.co2_evite_kg : '—'}</strong><span>{t('home.stats.co2')}</span></div>
          </div>
        </div>
      </section>

      {/* 2. Comment ça marche */}
      <section className="section">
        <div className="container">
          <div className="section-heading">
            <div>
              <h2>Comment ça marche</h2>
              <p>Trois étapes entre vous et votre destination.</p>
            </div>
          </div>
          <div className="home-columns">
            <div className="home-column">
              <span className="step-number">01</span>
              <h3>Recherchez</h3>
              <p>Indiquez votre départ, votre destination et la date.</p>
            </div>
            <div className="home-column">
              <span className="step-number">02</span>
              <h3>Réservez</h3>
              <p>Envoyez une demande de place au conducteur.</p>
            </div>
            <div className="home-column">
              <span className="step-number">03</span>
              <h3>Partez</h3>
              <p>Une fois la demande acceptée, retrouvez-vous au point de départ.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Prochains trajets (données réelles) */}
      <section className="section section-white">
        <div className="container">
          <div className="section-heading">
            <div>
              <h2>{t('home.upcoming')}</h2>
              <p>Des membres de votre campus proposent déjà des places.</p>
            </div>
            <Button to="/trajets" variant="outline" size="sm" className="section-action">Tous les trajets</Button>
          </div>
          {trips.length > 0 ? (
            <div className="grid grid-3">
              {trips.map((trip) => <TripCard key={trip.id} trip={trip} />)}
            </div>
          ) : (
            <p className="muted">Aucun trajet publié pour le moment.</p>
          )}

          {routes.length > 0 ? (
            <>
              <h3 style={{ marginTop: 40, marginBottom: 14 }}>{t('home.routes')}</h3>
              <div className="home-routes">
                {routes.map((route) => (
                  <Link key={route.depart + route.destination} className="route-card"
                    to={`/trajets?depart=${encodeURIComponent(route.depart)}&destination=${encodeURIComponent(route.destination)}`}>
                    <strong>{route.depart} → {route.destination}</strong>
                    <span>{route.n} trajet(s) publié(s)</span>
                  </Link>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </section>

      {/* 4. Pourquoi DINI M3AK */}
      <section className="section">
        <div className="container">
          <div className="section-heading">
            <div>
              <h2>Pourquoi DINI M3AK</h2>
              <p>Pensé pour le quotidien de votre établissement.</p>
            </div>
          </div>
          <div className="home-columns">
            <div className="home-column"><h3>Moins cher</h3><p>Partagez les frais du trajet entre passagers.</p></div>
            <div className="home-column"><h3>Simple</h3><p>Une recherche, une demande, un suivi clair.</p></div>
            <div className="home-column"><h3>Même établissement</h3><p>Partagez la route avec des personnes dont les trajets sont proches des vôtres.</p></div>
          </div>
        </div>
      </section>

      {/* 5. Un espace par établissement (données réelles) */}
      <section className="section section-white">
        <div className="container">
          <div className="section-heading">
            <div>
              <h2>Un espace propre à chaque établissement</h2>
              <p>Les trajets ne sont visibles qu’après connexion, par les membres du même établissement.</p>
            </div>
            <Button to="/etablissements" variant="outline" size="sm" className="section-action">Découvrir</Button>
          </div>
          <div className="institution-strip" style={{ marginTop: 0 }}>
            {institutions.slice(0, 4).map((institution) => (
              <Link key={institution.id} to={`/trajets?institution_id=${institution.id}`} className="institution-chip">
                <span className="institution-logo">{institution.nom.slice(0, 2).toUpperCase()}</span>
                <div>
                  <strong>{institution.nom}</strong>
                  <span>{institution.ville} · {institution.membres} membres</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Confiance (bande sombre) */}
      <section className="section section-dark">
        <div className="container">
          <div className="section-heading">
            <div>
              <h2>Roulez en toute confiance</h2>
              <p style={{ color: 'rgba(255,255,255,.85)' }}>Des repères clairs avant chaque réservation.</p>
            </div>
          </div>
          <div className="home-columns">
            <div className="home-column"><h3>{t('home.feature1.title')}</h3><p>{t('home.feature1.text')}</p></div>
            <div className="home-column"><h3>{t('home.feature2.title')}</h3><p>{t('home.feature2.text')}</p></div>
            <div className="home-column"><h3>{t('home.feature3.title')}</h3><p>{t('home.feature3.text')}</p></div>
          </div>
        </div>
      </section>

      {/* 7. Appel à l'action */}
      <section className="cta-band">
        <h2>Vous avez des places libres ?</h2>
        <p>Publiez votre trajet et partagez les frais.</p>
        <div className="cta-actions">
          <Button to={publishLink} variant="dark">Publier un trajet</Button>
          {user ? <Button to={homePath} variant="light">Mon espace</Button> : null}
        </div>
      </section>
    </>
  )
}
