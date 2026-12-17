import { CalendarDays, CheckCircle2, Flag, MessageSquareWarning, ShieldAlert } from 'lucide-react'
import {
  Button, Card, EmptyState, PageLoader, StatusBadge,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useFetch } from '../../hooks/useFetch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate, formatDateTime, statusLabels } from '../../utils/format'

const TYPE_ICONS = {
  VEHICULE_NON_CONFORME: ShieldAlert,
  CONDUCTEUR_ABSENT: CalendarDays,
  COMPORTEMENT: MessageSquareWarning,
  SECURITE: ShieldAlert,
  AUTRE: Flag,
}

export default function Reports() {
  useDocumentTitle('Mes signalements')
  const { data, loading, error, refetch } = useFetch('/profile/reports')
  const reports = Array.isArray(data) ? data : []

  const open = reports.filter((report) => ['OPEN', 'UNDER_REVIEW'].includes(report.statut)).length
  const resolved = reports.filter((report) => ['RESOLVED', 'REJECTED'].includes(report.statut)).length

  return (
    <>
      <PageHeader
        title="Mes signalements"
        text="Suivez les signalements transmis à votre établissement et les décisions prises."
        actions={<Button to="/membre/reservations" variant="outline" icon={Flag}>Mes réservations</Button>}
      />

      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="stat-card">
          <span className="stat-icon tone-dark"><Flag size={20} /></span>
          <div className="stat-body">
            <span className="stat-label">Signalements déposés</span>
            <strong className="stat-value">{reports.length}</strong>
            <span className="stat-hint">Depuis votre inscription</span>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon tone-amber"><MessageSquareWarning size={20} /></span>
          <div className="stat-body">
            <span className="stat-label">En cours d’examen</span>
            <strong className="stat-value">{open}</strong>
            <span className="stat-hint">Traités par votre établissement</span>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon tone-green"><CheckCircle2 size={20} /></span>
          <div className="stat-body">
            <span className="stat-label">Traités</span>
            <strong className="stat-value">{resolved}</strong>
            <span className="stat-hint">Décisions communiquées</span>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 22 }}>
        {error ? (
          <div className="error-box">
            <strong>Impossible de charger vos signalements</strong>
            <span>{error.message}</span>
            <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
          </div>
        ) : loading && !data ? (
          <PageLoader label="Chargement de vos signalements…" />
        ) : reports.length === 0 ? (
          <Card>
            <EmptyState
              icon={Flag}
              title="Aucun signalement"
              text="Vous n’avez déposé aucun signalement. En cas de problème pendant un trajet, utilisez le bouton « Signaler » depuis votre réservation."
              action={<Button to="/membre/reservations" variant="outline">Voir mes réservations</Button>}
            />
          </Card>
        ) : (
          <div className="stack">
            {reports.map((report) => {
              const Icon = TYPE_ICONS[report.type] || Flag
              return (
                <article key={report.id} className="res-card">
                  <div className="res-top">
                    <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
                      <span className="stat-icon tone-red"><Icon size={20} /></span>
                      <div>
                        <div className="res-route" style={{ fontSize: 15 }}>
                          {statusLabels[report.type] || report.type}
                        </div>
                        <div className="res-meta" style={{ marginTop: 6 }}>
                          <span><CalendarDays size={13} /> Déposé le {formatDateTime(report.created_at)}</span>
                          <span>Trajet : {report.depart} → {report.destination}</span>
                          <span>Concerne : {report.cible_prenom ? `${report.cible_prenom} ${report.cible_nom}` : 'Non précisé'}</span>
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={report.statut} />
                  </div>

                  <p className="prose" style={{ fontSize: 13 }}>{report.description}</p>

                  {report.decision ? (
                    <div className={`res-banner ${report.statut === 'RESOLVED' ? 'success' : report.statut === 'REJECTED' ? 'danger' : ''}`}>
                      <strong>Décision de l’établissement : </strong>{report.decision}
                      {report.resolved_at ? ` · ${formatDateTime(report.resolved_at)}` : ''}
                    </div>
                  ) : (
                    <div className="res-banner warning">
                      Votre signalement est en cours d’examen par l’administration de {report.institution_nom}.
                    </div>
                  )}

                  <div className="res-foot">
                    <div className="res-foot-left">
                      <span className="muted tiny">Réservation #{report.reservation_id} · Trajet du {formatDate(report.date_depart)}</span>
                    </div>
                    <div className="res-actions">
                      <Button to={`/membre/reservations/${report.reservation_id}`} variant="outline" size="sm">
                        Voir la réservation
                      </Button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
