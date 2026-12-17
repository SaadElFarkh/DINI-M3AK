import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BadgeCheck, Car, CheckCircle2, Clock3, Search, UserCog, XCircle,
} from 'lucide-react'
import {
  Avatar, Badge, Button, Card, EmptyState, PageLoader, Rating, StatCard, StatusBadge, Tabs,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import ReasonModal from '../../components/ReasonModal'
import InstitutionScopeSelect from '../../components/InstitutionScopeSelect'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate, formatDateTime } from '../../utils/format'

const TABS = [
  { value: 'ALL', label: 'Tous' },
  { value: 'UNDER_REVIEW', label: 'En examen' },
  { value: 'PENDING', label: 'En attente' },
  { value: 'VERIFIED', label: 'Vérifiés' },
  { value: 'REJECTED', label: 'Refusés' },
]

export default function AdminDrivers() {
  useDocumentTitle('Conducteurs')
  const { toast } = useToast()
  const [institution, setInstitution] = useState('')
  const [tab, setTab] = useState('ALL')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)

  const url = `/admin/drivers${institution ? `?institution_id=${institution}` : ''}`
  const { data, loading, error, refetch } = useFetch(url, [url])
  const drivers = Array.isArray(data) ? data : []

  const counts = useMemo(() => ({
    total: drivers.length,
    under: drivers.filter((d) => d.driver_status === 'UNDER_REVIEW').length,
    verified: drivers.filter((d) => d.driver_status === 'VERIFIED').length,
    rejected: drivers.filter((d) => d.driver_status === 'REJECTED').length,
  }), [drivers])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return drivers.filter((driver) => {
      if (tab !== 'ALL' && driver.driver_status !== tab) return false
      if (!q) return true
      return `${driver.prenom} ${driver.nom} ${driver.email} ${driver.telephone || ''}`
        .toLowerCase()
        .includes(q)
    })
  }, [drivers, tab, search])

  const tabs = TABS.map((item) => ({
    ...item,
    count: item.value === 'ALL'
      ? counts.total
      : item.value === 'UNDER_REVIEW'
        ? counts.under
        : item.value === 'VERIFIED'
          ? counts.verified
          : item.value === 'REJECTED'
            ? counts.rejected
            : drivers.filter((d) => d.driver_status === 'PENDING').length,
  }))

  const verify = async (driver) => {
    setBusyId(driver.id)
    try {
      await api.patch(`/admin/drivers/${driver.id}/verify`)
      toast(`${driver.prenom} ${driver.nom} est désormais conducteur vérifié.`)
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const reject = async (reason) => {
    if (!rejectTarget) return
    setBusyId(rejectTarget.id)
    try {
      await api.patch(`/admin/drivers/${rejectTarget.id}/reject`, { motif: reason })
      toast('Demande conducteur refusée.')
      setRejectTarget(null)
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Conducteurs"
        text="Vérifiez les profils conducteurs et suivez leur activité dans l’établissement."
        actions={<Button to="/admin/vehicules" variant="outline" icon={Car}>Vérifier les véhicules</Button>}
      />

      <div className="stat-grid">
        <StatCard label="Profils conducteurs" value={counts.total} icon={UserCog} tone="dark" hint="Tous statuts" />
        <StatCard label="En examen" value={counts.under} icon={Clock3} tone="amber" hint="À traiter en priorité" />
        <StatCard label="Vérifiés" value={counts.verified} icon={BadgeCheck} tone="green" hint="Peuvent publier des trajets" />
        <StatCard label="Refusés" value={counts.rejected} icon={XCircle} tone="red" hint="Dossiers rejetés" />
      </div>

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Rechercher un conducteur…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <InstitutionScopeSelect value={institution} onChange={(value) => { setInstitution(value); setTab('ALL') }} />
        <div className="toolbar-spacer" />
        <span className="muted tiny">{filtered.length} conducteur(s)</span>
      </div>

      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger les conducteurs</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement des conducteurs…" />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={UserCog}
            title="Aucun conducteur dans cette catégorie"
            text={drivers.length === 0
              ? 'Les demandes conducteur déposées par les membres apparaîtront ici.'
              : 'Aucun profil ne correspond à votre recherche.'}
            action={search ? <Button variant="outline" onClick={() => setSearch('')}>Effacer la recherche</Button> : null}
          />
        </Card>
      ) : (
        <div className="stack">
          {filtered.map((driver) => {
            const canVerify = driver.driver_status !== 'VERIFIED'
            return (
              <Card className="card-pad" key={driver.id}>
                <div className="row-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div className="row" style={{ gap: 12, minWidth: 0 }}>
                    <Avatar size={50} user={driver} />
                    <div style={{ minWidth: 0 }}>
                      <div className="row-wrap" style={{ gap: 8 }}>
                        <strong style={{ fontSize: 15 }}>{driver.prenom} {driver.nom}</strong>
                        <StatusBadge status={driver.driver_status} />
                        {driver.institution_nom ? <Badge tone="grey">{driver.institution_nom}</Badge> : null}
                      </div>
                      <div className="muted small" style={{ marginTop: 3 }}>{driver.email}{driver.telephone ? ` · ${driver.telephone}` : ''}</div>
                      <div className="row-wrap muted tiny" style={{ gap: 14, marginTop: 8 }}>
                        <span><Car size={12} style={{ verticalAlign: '-2px' }} /> {driver.vehicles_count || 0} véhicule(s) actif(s)</span>
                        <span>{driver.trips_count || 0} trajet(s) publié(s)</span>
                        {driver.submitted_at ? <span>Demande déposée le {formatDate(driver.submitted_at)}</span> : null}
                        {driver.verified_at ? <span>Vérifié le {formatDateTime(driver.verified_at)}</span> : null}
                      </div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 12 }}>
                    <div style={{ textAlign: 'right' }}>
                      <Rating value={driver.note_moyenne || 0} size={13} />
                      <div className="muted tiny" style={{ marginTop: 2 }}>{driver.trips_count || 0} trajets</div>
                    </div>
                  </div>
                </div>

                {driver.motif_rejet ? (
                  <div className="res-banner danger" style={{ marginTop: 12 }}>
                    <strong>Motif du dernier refus : </strong>{driver.motif_rejet}
                  </div>
                ) : null}

                <div className="row-wrap" style={{ marginTop: 14, gap: 8 }}>
                  {canVerify ? (
                    <Button
                      size="sm"
                      icon={CheckCircle2}
                      loading={busyId === driver.id}
                      onClick={() => verify(driver)}
                    >
                      Vérifier le profil
                    </Button>
                  ) : (
                    <Badge tone="green" dot>Profil vérifié</Badge>
                  )}
                  {driver.driver_status !== 'REJECTED' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      icon={XCircle}
                      disabled={busyId === driver.id}
                      onClick={() => setRejectTarget(driver)}
                    >
                      Refuser
                    </Button>
                  ) : null}
                  <Button size="sm" variant="ghost" to={`/admin/membres/${driver.id}`}>
                    Ouvrir la fiche membre
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <p className="muted tiny" style={{ marginTop: 16 }}>
        Un conducteur doit disposer d’un véhicule vérifié avant de pouvoir publier un trajet.
        {' '}<Link to="/admin/vehicules">Gérer les véhicules</Link>.
      </p>

      <ReasonModal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        onSubmit={reject}
        loading={busyId === rejectTarget?.id}
        title="Refuser cette demande conducteur ?"
        message={rejectTarget ? `${rejectTarget.prenom} ${rejectTarget.nom} · ${rejectTarget.email}` : ''}
        label="Motif du refus"
        placeholder="Expliquez pourquoi la demande est refusée (5 caractères minimum)."
        confirmLabel="Refuser la demande"
      />
    </>
  )
}
