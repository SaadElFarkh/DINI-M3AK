import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Building2, MapPin, Search, Users } from 'lucide-react'
import { PageHero } from '../../layouts/PublicLayout'
import { Badge, Button, EmptyState, Input, Skeleton } from '../../components/ui'
import { useFetch } from '../../hooks/useFetch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

export default function Institutions() {
  useDocumentTitle('Établissements')
  const [query, setQuery] = useState('')
  const { data: institutions, loading, error } = useFetch('/public/institutions')

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return institutions || []
    return (institutions || []).filter(
      (institution) =>
        institution.nom.toLowerCase().includes(term) ||
        institution.ville.toLowerCase().includes(term),
    )
  }, [institutions, query])

  return (
    <>
      <PageHero
        eyebrow="Établissements"
        title="Les campus partenaires de DINI M3AK"
        text="Chaque établissement dispose de son propre espace, de ses membres vérifiés et de ses trajets. Les échanges restent encadrés par l’administration du campus."
      />

      <section className="section section-sm">
        <div className="container">
          <div className="toolbar">
            <div className="toolbar-search">
              <Search size={16} />
              <Input
                name="institution-search"
                placeholder="Rechercher un établissement ou une ville…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Rechercher un établissement"
              />
            </div>
            <div className="toolbar-spacer" />
            <span className="muted small">{filtered.length} établissement{filtered.length > 1 ? 's' : ''}</span>
          </div>

          {error ? (
            <div className="error-box">
              <strong>Impossible de charger les établissements</strong>
              <span>{error.message}</span>
            </div>
          ) : loading ? (
            <div className="grid grid-3">
              {[1, 2, 3].map((key) => <Skeleton key={key} height={210} radius={18} />)}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="Aucun établissement trouvé"
              text="Essayez un autre nom ou une autre ville."
              action={<Button variant="outline" onClick={() => setQuery('')}>Réinitialiser</Button>}
            />
          ) : (
            <div className="grid grid-3">
              {filtered.map((institution) => (
                <article key={institution.id} className="institution-card">
                  <div className="institution-card-head">
                    <span className="institution-logo">
                      {institution.nom.slice(0, 2).toUpperCase()}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <h3>{institution.nom}</h3>
                      <span><MapPin size={12} /> {institution.ville}</span>
                    </div>
                    <Badge tone="green" dot style={{ marginInlineStart: 'auto' }}>Actif</Badge>
                  </div>
                  <div className="institution-card-body">
                    <div>
                      <strong>{institution.membres}</strong>
                      <span>membres actifs</span>
                    </div>
                    <div>
                      <strong>{institution.trajets_a_venir}</strong>
                      <span>trajets à venir</span>
                    </div>
                  </div>
                  <p className="muted small" style={{ padding: '0 18px 16px' }}>
                    {institution.description || 'Établissement partenaire DINI M3AK.'}
                  </p>
                  <div className="institution-card-foot">
                    <span className="tiny muted">
                      <Users size={13} /> {institution.email_domaine || 'Ouvert aux membres'}
                    </span>
                    <Link to={`/trajets?institution_id=${institution.id}`} className="tbtn dark">
                      Voir les trajets <ArrowRight size={13} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section section-cream">
        <div className="container">
          <div className="split">
            <div>
              <span className="eyebrow">Vous représentez un établissement ?</span>
              <h2 style={{ marginTop: 10 }}>Ouvrez un espace pour votre campus</h2>
              <p className="muted" style={{ marginTop: 12, maxWidth: 560 }}>
                Un administrateur dédié valide les inscriptions, vérifie les conducteurs et leurs véhicules,
                traite les signalements et anime la communauté. Les données restent isolées entre établissements.
              </p>
              <div className="row-wrap" style={{ marginTop: 20 }}>
                <Button to="/contact" icon={Building2}>Contacter l’équipe</Button>
                <Button to="/comment-ca-marche" variant="outline">Découvrir le fonctionnement</Button>
              </div>
            </div>
            <div className="panel">
              <div className="panel-head"><h2>Un cadre de confiance</h2></div>
              <div className="panel-body stack-sm">
                <div className="info-row"><span className="info-label">Isolation</span><span className="info-value">Chaque membre ne voit que son établissement.</span></div>
                <div className="info-row"><span className="info-label">Validation</span><span className="info-value">Comptes, conducteurs et véhicules contrôlés.</span></div>
                <div className="info-row"><span className="info-label">Modération</span><span className="info-value">Signalements et avis traités par l’administration.</span></div>
                <div className="info-row"><span className="info-label">Traçabilité</span><span className="info-value">Journal d’audit des actions administratives.</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
