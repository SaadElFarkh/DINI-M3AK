import { Link } from 'react-router-dom'
import {
  ArrowRight, Building2, Car, CheckCircle2, Flag, Mail, MapPin, ScrollText,
  ShieldCheck, Ticket, TrendingUp, UserRound, Users,
} from 'lucide-react'
import {
  Badge, Button, Card, PageLoader, StatCard, StatusBadge,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import SeriesChart from '../../components/SeriesChart'
import AuditTrail from '../../components/AuditTrail'
import { useFetch } from '../../hooks/useFetch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate } from '../../utils/format'
import { institutionStatusLabels } from '../../utils/labels'

export default function SuperDashboard() {
  useDocumentTitle('Super administration')
  const { data, loading, error, refetch } = useFetch('/admin/dashboard')

  if (loading && !data) return <PageLoader label="Chargement de la plateforme…" />

  if (error) {
    return (
      <>
        <PageHeader title="Vue d’ensemble" />
        <div className="error-box">
          <strong>Impossible de charger le tableau de bord</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      </>
    )
  }

  const stats = data?.stats || {}
  const institutions = data?.per_institution || []
  const recentUsers = data?.recent_users || []
  const recentActions = data?.recent_actions || []
  const series = data?.series || []
  const statuses = data?.trips_by_status || {}
  const totalTrips = Object.values(statuses).reduce((sum, value) => sum + Number(value || 0), 0) || Number(stats.trajets || 0)
  const completion = totalTrips ? Math.round(((stats.trajets_termines || 0) / totalTrips) * 100) : 0

  return (
    <>
      <PageHeader
        title="Super administration"
        text="Pilotage global de la plateforme DINI M3AK : établissements, comptes et activité."
        actions={(
          <>
            <Button to="/admin/etablissements/nouveau" variant="outline" icon={Building2}>Nouvel établissement</Button>
            <Button to="/admin/administrateurs" icon={ShieldCheck}>Administrateurs</Button>
          </>
        )}
      />

      <div className="stat-grid">
        <StatCard label="Établissements" value={stats.etablissements || 0} icon={Building2} tone="lime" hint={`${stats.etablissements_actifs || 0} actif(s)`} to="/admin/etablissements" />
        <StatCard label="Membres" value={stats.membres || 0} icon={Users} tone="dark" hint={`${stats.utilisateurs || 0} utilisateurs au total`} to="/admin/membres" />
        <StatCard label="Trajets" value={stats.trajets || 0} icon={MapPin} tone="blue" hint={`${completion}% terminés`} to="/admin/trajets" />
        <StatCard label="Réservations" value={stats.reservations || 0} icon={Ticket} tone="amber" hint="Toute la plateforme" to="/admin/reservations" />
      </div>

      <div className="stat-grid">
        <StatCard label="Signalements ouverts" value={stats.signalements || 0} icon={Flag} tone="red" hint={`${data?.open_reports || 0} dossier(s) ouvert(s)`} to="/admin/signalements" />
        <StatCard label="Membres en attente" value={data?.pending_members || 0} icon={UserRound} tone="amber" hint="Validation requise" to="/admin/membres?statut=PENDING" />
        <StatCard label="Messages de contact" value={data?.new_messages || 0} icon={Mail} tone="blue" hint="Nouveaux messages" to="/admin/messages" />
        <StatCard label="Trajets terminés" value={stats.trajets_termines || 0} icon={TrendingUp} tone="green" hint="Depuis le lancement" />
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Activité des 7 derniers jours</h2>
                <p>Nouveaux membres, trajets et réservations sur la plateforme.</p>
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
                <h2>Établissements</h2>
                <p>Activité par établissement.</p>
              </div>
              <Link to="/admin/etablissements">Tout gérer <ArrowRight size={13} /></Link>
            </div>
            <div className="panel-body flush">
              {institutions.length === 0 ? (
                <div className="table-empty">Aucun établissement enregistré.</div>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Établissement</th>
                        <th>Membres</th>
                        <th>Trajets</th>
                        <th>Réservations</th>
                        <th>Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      {institutions.slice(0, 8).map((institution) => (
                        <tr key={institution.id}>
                          <td>
                            <div className="route-cell">
                              <strong>{institution.nom}</strong>
                              <span>{institution.ville}</span>
                            </div>
                          </td>
                          <td className="num">{institution.membres}</td>
                          <td className="num">{institution.trajets}</td>
                          <td className="num">{institution.reservations}</td>
                          <td>
                            <Badge tone={institution.statut === 'ACTIVE' ? 'green' : 'grey'} dot>
                              {institutionStatusLabels[institution.statut] || institution.statut}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>

        <div className="dash-col">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Derniers comptes</h2>
                <p>Inscriptions récentes sur la plateforme.</p>
              </div>
              <Link to="/admin/membres">Gérer</Link>
            </div>
            <div className="panel-body">
              {recentUsers.length === 0 ? (
                <p className="muted small">Aucun compte récent.</p>
              ) : (
                <div className="detail-list">
                  {recentUsers.map((member) => (
                    <div className="detail-list-item" key={member.id}>
                      <span className="role-pill">{(member.prenom || '?').charAt(0)}{(member.nom || '?').charAt(0)}</span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <strong>{member.prenom} {member.nom}</strong>
                        <span>{member.email}{member.institution_nom ? ` · ${member.institution_nom}` : ''}</span>
                      </div>
                      <StatusBadge status={member.account_status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Journal global</h2>
                <p>Dernières actions administratives.</p>
              </div>
              <Link to="/admin/audit">Tout voir</Link>
            </div>
            <div className="panel-body">
              <AuditTrail rows={recentActions.slice(0, 7)} showInstitution compact />
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Raccourcis</h2>
              </div>
            </div>
            <div className="panel-body">
              <div className="quick-actions">
                <Link to="/admin/etablissements" className="quick-action"><Building2 size={18} /><span>Établissements</span></Link>
                <Link to="/admin/administrateurs" className="quick-action"><ShieldCheck size={18} /><span>Administrateurs</span></Link>
                <Link to="/admin/parametres" className="quick-action"><Car size={18} /><span>Paramètres</span></Link>
                <Link to="/admin/audit" className="quick-action"><ScrollText size={18} /><span>Journal global</span></Link>
                <Link to="/admin" className="quick-action primary"><CheckCircle2 size={18} /><span>Administration</span></Link>
              </div>
            </div>
          </section>
        </div>
      </div>

      <p className="muted tiny" style={{ marginTop: 12 }}>
        Dernière synchronisation : {formatDate(new Date().toISOString())}. Les statistiques sont calculées en temps réel.
      </p>
    </>
  )
}
