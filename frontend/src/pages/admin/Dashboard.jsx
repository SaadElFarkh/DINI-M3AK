import { Link } from 'react-router-dom'
import {
  ArrowRight, Building2, Car, CheckCircle2, Clock3, Flag, MapPin, Ticket, TrendingUp, Users,
} from 'lucide-react'
import {
  Alert, Badge, Button, Card, PageLoader, StatCard, StatusBadge,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import SeriesChart from '../../components/SeriesChart'
import AuditTrail from '../../components/AuditTrail'
import { useFetch } from '../../hooks/useFetch'
import { useAuth } from '../../context/AuthContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate, formatTime, money } from '../../utils/format'

export default function AdminDashboard() {
  useDocumentTitle('Administration')
  const { user } = useAuth()
  const { data, loading, error, refetch } = useFetch('/admin/dashboard')

  if (loading && !data) return <PageLoader label="Chargement du tableau de bord…" />

  if (error) {
    return (
      <>
        <PageHeader title="Tableau de bord" />
        <div className="error-box">
          <strong>Impossible de charger le tableau de bord</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      </>
    )
  }

  const stats = data?.stats || {}
  const reportStats = data?.report_stats || {}
  const reviewStats = data?.review_stats || {}
  const global = data?.scope === 'global'
  const institutionName = data?.institution?.nom || user?.institution?.nom || 'votre établissement'
  const recentUsers = data?.recent_users || []
  const recentTrips = data?.recent_trips || []
  const openReports = data?.open_reports || []
  const recentActions = data?.recent_actions || []
  const topRoutes = data?.top_routes || []
  const series = data?.series || []
  const statuses = data?.trips_by_status || {}

  const totalTrips = Object.values(statuses).reduce((sum, value) => sum + Number(value || 0), 0) || Number(stats.trajets || 0)

  return (
    <>
      <PageHeader
        title={global ? 'Vue globale de la plateforme' : `Administration — ${institutionName}`}
        text={global
          ? 'Vous consultez l’ensemble des établissements en tant que super administrateur.'
          : 'Pilotez les membres, les conducteurs et les trajets de votre établissement.'}
        actions={(
          <>
            <Button to="/admin/annonces" variant="outline">Envoyer une annonce</Button>
            <Button to="/admin/membres">Gérer les membres</Button>
          </>
        )}
      />

      {global ? (
        <Alert tone="info" title="Portée globale" icon={Building2}>
          Les chiffres ci-dessous couvrent toute la plateforme. Pour agir sur un établissement précis,
          utilisez les filtres de chaque page ou la <Link to="/admin/etablissements">gestion des établissements</Link>.
        </Alert>
      ) : null}

      <div className="stat-grid">
        <StatCard
          label={global ? 'Établissements' : 'Membres'}
          value={global ? stats.etablissements || 0 : stats.membres || 0}
          icon={global ? Building2 : Users}
          tone="lime"
          hint={global ? `${stats.etablissements_actifs || 0} actif(s)` : `${stats.en_attente || 0} en attente`}
          to={global ? '/admin/etablissements' : '/admin/membres'}
        />
        <StatCard
          label="Conducteurs"
          value={stats.conducteurs || 0}
          icon={Car}
          tone="dark"
          hint="Profils conducteurs"
          to="/admin/conducteurs"
        />
        <StatCard
          label="Trajets"
          value={stats.trajets || 0}
          icon={MapPin}
          tone="blue"
          hint={`${stats.trajets_termines || 0} terminé(s)`}
          to="/admin/trajets"
        />
        <StatCard
          label="Réservations"
          value={stats.reservations || 0}
          icon={Ticket}
          tone="amber"
          hint={`${data?.pending_requests || 0} en attente`}
          to="/admin/reservations"
        />
      </div>

      <div className="stat-grid">
        <StatCard label="Signalements ouverts" value={reportStats.ouverts || 0} icon={Flag} tone="red" hint={`${reportStats.total || 0} au total`} to="/admin/signalements" />
        <StatCard label="Membres en attente" value={data?.pending_members || 0} icon={Clock3} tone="amber" hint="Validation requise" to="/admin/membres?statut=PENDING" />
        <StatCard label="Avis publiés" value={reviewStats.total || 0} icon={CheckCircle2} tone="green" hint={`Note moyenne ${Number(reviewStats.moyenne || 0).toFixed(1)}`} to="/admin/avis" />
        <StatCard label="Trajets terminés" value={stats.trajets_termines || 0} icon={TrendingUp} tone="dark" hint={totalTrips ? `${Math.round(((stats.trajets_termines || 0) / totalTrips) * 100)}% des trajets` : 'Aucun trajet'} />
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Activité des 7 derniers jours</h2>
                <p>Nouveaux membres, trajets publiés et réservations.</p>
              </div>
            </div>
            <div className="panel-body">
              <SeriesChart
                series={series}
                keys={[
                  { key: 'membres', label: 'Membres', className: 'b1', legendColor: '#a8e430' },
                  { key: 'trajets', label: 'Trajets', className: 'b2', legendColor: '#1b1b16' },
                  { key: 'reservations', label: 'Réservations', className: 'b3', legendColor: '#cfcfbd' },
                ]}
              />
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Derniers trajets</h2>
                <p>Les trajets récemment publiés dans le périmètre.</p>
              </div>
              <Link to="/admin/trajets">Tout voir <ArrowRight size={13} /></Link>
            </div>
            <div className="panel-body flush">
              {recentTrips.length === 0 ? (
                <div className="table-empty">Aucun trajet enregistré.</div>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Trajet</th>
                        <th>Départ</th>
                        <th>Conducteur</th>
                        <th>Places</th>
                        <th>Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentTrips.map((trip) => (
                        <tr key={trip.id}>
                          <td>
                            <div className="route-cell">
                              <strong>{trip.depart} → {trip.destination}</strong>
                              <span>{money(trip.prix)} · {trip.institution_nom || '—'}</span>
                            </div>
                          </td>
                          <td>
                            <div className="tiny">{formatDate(trip.date_depart)}</div>
                            <div className="tiny muted">{formatTime(trip.heure_depart)}</div>
                          </td>
                          <td className="tiny">{trip.conducteur_prenom} {trip.conducteur_nom}</td>
                          <td className="num">{trip.places_restantes}/{trip.nombre_places_proposees}</td>
                          <td><StatusBadge status={trip.statut} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Signalements à traiter</h2>
                <p>Les dossiers ouverts ou en cours d’examen.</p>
              </div>
              <Link to="/admin/signalements">Tout voir <ArrowRight size={13} /></Link>
            </div>
            <div className="panel-body">
              {openReports.length === 0 ? (
                <p className="muted small">Aucun signalement ouvert. Tout est à jour.</p>
              ) : (
                <div className="stack-sm">
                  {openReports.map((report) => (
                    <div className="detail-list-item" key={report.id} style={{ paddingBlock: 10 }}>
                      <span className="audit-icon"><Flag size={15} /></span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <strong>{report.auteur_prenom} {report.auteur_nom} · {report.depart} → {report.destination}</strong>
                        <span>{report.description?.slice(0, 120)}{report.description?.length > 120 ? '…' : ''}</span>
                      </div>
                      <StatusBadge status={report.statut} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        <div className="dash-col">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Membres en attente</h2>
                <p>Comptes à valider pour rejoindre {global ? 'la plateforme' : 'l’établissement'}.</p>
              </div>
              <Link to="/admin/membres?statut=PENDING">Gérer</Link>
            </div>
            <div className="panel-body">
              {recentUsers.length === 0 ? (
                <p className="muted small">Aucun membre récent.</p>
              ) : (
                <div className="detail-list">
                  {recentUsers.slice(0, 5).map((member) => (
                    <Link className="detail-list-item" key={member.id} to={`/admin/membres/${member.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                      <span className="role-pill">{member.identifiant_membre || '—'}</span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <strong>{member.prenom} {member.nom}</strong>
                        <span>{member.email}</span>
                      </div>
                      <StatusBadge status={member.account_status} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Top itinéraires</h2>
                <p>Les trajets les plus publiés.</p>
              </div>
            </div>
            <div className="panel-body">
              {topRoutes.length === 0 ? (
                <p className="muted small">Pas encore de données.</p>
              ) : (
                <div className="detail-list">
                  {topRoutes.map((route, index) => (
                    <div className="detail-list-item" key={`${route.depart}-${route.destination}`}>
                      <Badge tone={index === 0 ? 'lime' : 'grey'}>{index + 1}</Badge>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <strong>{route.depart} → {route.destination}</strong>
                        <span>{route.n} trajet(s) publié(s)</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Dernières actions</h2>
                <p>Journal d’audit récent.</p>
              </div>
              <Link to="/admin/audit">Tout voir</Link>
            </div>
            <div className="panel-body">
              <AuditTrail rows={recentActions.slice(0, 6)} showInstitution={global} compact />
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
