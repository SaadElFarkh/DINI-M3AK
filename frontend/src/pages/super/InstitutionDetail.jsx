import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft, BriefcaseBusiness, Building2, Car, Clock3, Flag, GraduationCap,
  Mail, MapPin, Pencil, Power, ShieldCheck, Ticket, Users,
} from 'lucide-react'
import {
  Avatar, Badge, Button, Card, InfoRow, PageLoader, StatCard, StatusBadge,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../components/ConfirmDialog'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate } from '../../utils/format'
import { institutionStatusLabels, roleLabels } from '../../utils/labels'

export default function SuperInstitutionDetail() {
  useDocumentTitle('Fiche établissement')
  const { id } = useParams()
  const { toast } = useToast()
  const confirm = useConfirm()
  const { data: institution, loading, error, refetch } = useFetch(`/admin/institutions/${id}`, [id])
  const [busy, setBusy] = useState(false)

  if (loading && !institution) return <PageLoader label="Chargement de l’établissement…" />

  if (error && !institution) {
    return (
      <>
        <PageHeader title="Fiche établissement" />
        <div className="error-box">
          <strong>Établissement introuvable</strong>
          <span>{error.message}</span>
          <Button to="/admin/etablissements" variant="outline" icon={ArrowLeft}>Retour aux établissements</Button>
        </div>
      </>
    )
  }

  if (!institution) return null

  const stats = institution.stats || {}
  const admins = institution.admins || []
  const active = institution.statut === 'ACTIVE'

  const toggle = async () => {
    const nextActive = !active
    const ok = await confirm({
      title: nextActive ? 'Réactiver cet établissement ?' : 'Désactiver cet établissement ?',
      message: nextActive
        ? `${institution.nom} redeviendra accessible à ses membres.`
        : `${institution.nom} sera inaccessible jusqu’à réactivation. Les données sont conservées.`,
      confirmLabel: nextActive ? 'Réactiver' : 'Désactiver',
      tone: nextActive ? 'primary' : 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      await api.patch(`/admin/institutions/${institution.id}/toggle`)
      toast(nextActive ? 'Établissement réactivé.' : 'Établissement désactivé.')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title={institution.nom}
        text={`${institution.ville} · ${institution.adresse}`}
        actions={(
          <>
            <Button to="/admin/etablissements" variant="outline" icon={ArrowLeft}>Établissements</Button>
            <Button to={`/admin/etablissements/${institution.id}/modifier`} icon={Pencil}>Modifier</Button>
            <Button variant={active ? 'danger' : 'dark'} icon={Power} loading={busy} onClick={toggle}>
              {active ? 'Désactiver' : 'Réactiver'}
            </Button>
          </>
        )}
      />

      <section className="profile-header" style={{ marginBottom: 18 }}>
        <span className="institution-logo" style={{ width: 74, height: 74 }}><Building2 size={32} /></span>
        <div className="profile-id">
          <h1>{institution.nom}</h1>
          <p>{institution.ville} · {institution.email_domaine || 'Aucun domaine e-mail'}</p>
          <div className="profile-tags">
            <Badge tone={active ? 'green' : 'grey'} dot>
              {institutionStatusLabels[institution.statut] || institution.statut}
            </Badge>
            <Badge tone="grey">Créé le {formatDate(institution.created_at)}</Badge>
          </div>
        </div>
        <div className="profile-stats">
          <div><strong>{stats.membres || 0}</strong><span>membres</span></div>
          <div><strong>{stats.trajets || 0}</strong><span>trajets</span></div>
          <div><strong>{stats.reservations || 0}</strong><span>réservations</span></div>
        </div>
      </section>

      <div className="stat-grid">
        <StatCard label="Étudiants" value={stats.etudiants || 0} icon={GraduationCap} tone="lime" hint="Comptes étudiants" />
        <StatCard label="Employés" value={stats.employes || 0} icon={BriefcaseBusiness} tone="blue" hint="Personnel" />
        <StatCard label="Conducteurs" value={stats.conducteurs || 0} icon={Car} tone="dark" hint="Profils conducteurs" />
        <StatCard label="En attente" value={stats.en_attente || 0} icon={Clock3} tone="amber" hint="Comptes à valider" />
      </div>

      <div className="detail-layout">
        <div className="detail-main">
          <Card className="card-pad">
            <h2 className="section-title">Informations</h2>
            <div className="info-grid" style={{ marginTop: 12 }}>
              <InfoRow label="Ville" icon={MapPin}>{institution.ville}</InfoRow>
              <InfoRow label="Adresse" icon={MapPin}>{institution.adresse}</InfoRow>
              <InfoRow label="Domaine e-mail" icon={Mail}>{institution.email_domaine || 'Non défini'}</InfoRow>
              <InfoRow label="Création" icon={Clock3}>{formatDate(institution.created_at)}</InfoRow>
            </div>
            {institution.description ? (
              <p className="prose" style={{ marginTop: 14 }}>{institution.description}</p>
            ) : (
              <p className="muted small" style={{ marginTop: 14 }}>Aucune description renseignée.</p>
            )}
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="section-title">Administrateurs</h2>
                <p className="muted small">Comptes autorisés à gérer cet établissement.</p>
              </div>
              <Badge tone="grey">{admins.length}</Badge>
            </div>
            {admins.length === 0 ? (
              <p className="muted small">Aucun administrateur rattaché à cet établissement.</p>
            ) : (
              <div className="detail-list">
                {admins.map((admin) => (
                  <div className="detail-list-item" key={admin.id}>
                    <Avatar size={36} user={admin} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong>{admin.prenom} {admin.nom}</strong>
                      <span>{admin.email}</span>
                    </div>
                    <StatusBadge status={admin.account_status} />
                  </div>
                ))}
              </div>
            )}
            <Button to="/admin/membres" variant="outline" size="sm" style={{ marginTop: 12 }}>
              Gérer les administrateurs
            </Button>
          </Card>
        </div>

        <div className="detail-side">
          <Card className="card-pad">
            <h2 className="section-title">Activité</h2>
            <div className="detail-list" style={{ marginTop: 10 }}>
              <div className="detail-list-item">
                <Users size={16} />
                <div><strong>{stats.membres || 0} membres</strong><span>Comptes rattachés</span></div>
              </div>
              <div className="detail-list-item">
                <Ticket size={16} />
                <div><strong>{stats.reservations || 0} réservations</strong><span>Depuis la création</span></div>
              </div>
              <div className="detail-list-item">
                <Car size={16} />
                <div><strong>{stats.trajets_termines || 0} trajets terminés</strong><span>Sur {stats.trajets || 0} publiés</span></div>
              </div>
              <div className="detail-list-item">
                <Flag size={16} />
                <div><strong>{stats.signalements || 0} signalements</strong><span>Ouverts ou en examen</span></div>
              </div>
            </div>
          </Card>

          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 8 }}>
              <ShieldCheck size={17} />
              <h2 className="section-title" style={{ margin: 0 }}>Rôles sur la plateforme</h2>
            </div>
            <div className="row-wrap" style={{ gap: 6 }}>
              {['MEMBER', 'CONDUCTOR', 'ADMIN', 'ADMIN'].map((role) => (
                <span key={role} className={`role-pill ${role === 'CONDUCTOR' ? 'driver' : role === 'ADMIN' ? 'admin' : ''}`}>
                  {roleLabels[role]}
                </span>
              ))}
            </div>
            <p className="muted tiny" style={{ marginTop: 10 }}>
              Les membres de cet établissement peuvent être conducteurs après vérification de leur profil.
            </p>
          </Card>
        </div>
      </div>
    </>
  )
}
