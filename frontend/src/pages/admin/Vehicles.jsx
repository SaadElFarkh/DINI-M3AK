import { useMemo, useState } from 'react'
import {
  BadgeCheck, Car, CheckCircle2, Clock3, Search, ShieldCheck, Users, XCircle,
} from 'lucide-react'
import {
  Badge, Button, Card, EmptyState, PageLoader, StatCard, StatusBadge, Tabs,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import ReasonModal from '../../components/ReasonModal'
import InstitutionScopeSelect from '../../components/InstitutionScopeSelect'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate } from '../../utils/format'

const TABS = [
  { value: 'ALL', label: 'Tous' },
  { value: 'PENDING', label: 'En attente' },
  { value: 'VERIFIED', label: 'Vérifiés' },
  { value: 'REJECTED', label: 'Refusés' },
]

export default function AdminVehicles() {
  useDocumentTitle('Véhicules')
  const { toast } = useToast()
  const [institution, setInstitution] = useState('')
  const [tab, setTab] = useState('ALL')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)

  const url = `/admin/vehicles${institution ? `?institution_id=${institution}` : ''}`
  const { data, loading, error, refetch } = useFetch(url, [url])
  const vehicles = Array.isArray(data) ? data : []

  const counts = useMemo(() => ({
    total: vehicles.length,
    pending: vehicles.filter((v) => v.statut_verification === 'PENDING').length,
    verified: vehicles.filter((v) => v.statut_verification === 'VERIFIED').length,
    rejected: vehicles.filter((v) => v.statut_verification === 'REJECTED').length,
  }), [vehicles])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return vehicles.filter((vehicle) => {
      if (tab !== 'ALL' && vehicle.statut_verification !== tab) return false
      if (!q) return true
      return `${vehicle.marque} ${vehicle.modele} ${vehicle.matricule} ${vehicle.prenom} ${vehicle.nom}`
        .toLowerCase()
        .includes(q)
    })
  }, [vehicles, tab, search])

  const tabs = TABS.map((item) => ({
    ...item,
    count: item.value === 'ALL' ? counts.total : counts[item.value.toLowerCase()],
  }))

  const verify = async (vehicle) => {
    setBusyId(vehicle.id)
    try {
      await api.patch(`/admin/vehicles/${vehicle.id}/verify`, { statut: 'VERIFIED', motif: null })
      toast(`Véhicule ${vehicle.marque} ${vehicle.modele} vérifié.`)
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
      await api.patch(`/admin/vehicles/${rejectTarget.id}/verify`, { statut: 'REJECTED', motif: reason })
      toast('Véhicule refusé. Le conducteur a été notifié.')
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
        title="Véhicules"
        text="Contrôlez les véhicules déclarés par les conducteurs avant leur mise en circulation."
        actions={<Button to="/admin/conducteurs" variant="outline" icon={BadgeCheck}>Profils conducteurs</Button>}
      />

      <div className="stat-grid">
        <StatCard label="Véhicules" value={counts.total} icon={Car} tone="dark" hint="Tous statuts" />
        <StatCard label="En attente" value={counts.pending} icon={Clock3} tone="amber" hint="À vérifier" />
        <StatCard label="Vérifiés" value={counts.verified} icon={ShieldCheck} tone="green" hint="Autorisés à rouler" />
        <StatCard label="Refusés" value={counts.rejected} icon={XCircle} tone="red" hint="Non conformes" />
      </div>

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Rechercher par véhicule, matricule ou conducteur…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <InstitutionScopeSelect value={institution} onChange={(value) => { setInstitution(value); setTab('ALL') }} />
        <div className="toolbar-spacer" />
        <span className="muted tiny">{filtered.length} véhicule(s)</span>
      </div>

      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger les véhicules</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement des véhicules…" />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Car}
            title="Aucun véhicule dans cette catégorie"
            text={vehicles.length === 0
              ? 'Les véhicules ajoutés par les conducteurs apparaîtront ici pour vérification.'
              : 'Aucun véhicule ne correspond à votre recherche.'}
            action={search ? <Button variant="outline" onClick={() => setSearch('')}>Effacer la recherche</Button> : null}
          />
        </Card>
      ) : (
        <div className="grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {filtered.map((vehicle) => (
            <article className="vehicle-card" key={vehicle.id}>
              <div className="vehicle-photo" style={{ position: 'relative', height: 150, background: 'var(--cream-2)' }}>
                {vehicle.photo ? (
                  <img src={vehicle.photo} alt={`${vehicle.marque} ${vehicle.modele}`} />
                ) : (
                  <div className="row" style={{ height: '100%', justifyContent: 'center', color: 'var(--muted-2)' }}>
                    <Car size={42} />
                  </div>
                )}
                <StatusBadge status={vehicle.statut_verification} />
              </div>
              <div className="vehicle-body">
                <div className="row-between">
                  <h3>{vehicle.marque} {vehicle.modele}</h3>
                  {Number(vehicle.actif) === 1 ? <Badge tone="green">Actif</Badge> : <Badge tone="grey">Inactif</Badge>}
                </div>
                <span className="plate">{vehicle.matricule}</span>
                <div className="row-wrap muted small" style={{ marginTop: 6, gap: 12 }}>
                  <span><Users size={13} style={{ verticalAlign: '-2px' }} /> {vehicle.nombre_places} places</span>
                  <span>{vehicle.couleur}</span>
                </div>
                <div className="muted tiny" style={{ marginTop: 6 }}>
                  {vehicle.prenom} {vehicle.nom} · {vehicle.email}
                  {vehicle.institution_nom ? ` · ${vehicle.institution_nom}` : ''}
                </div>
                <div className="muted tiny">Ajouté le {formatDate(vehicle.created_at)}</div>
                {vehicle.motif_rejet ? (
                  <div className="res-banner danger" style={{ marginTop: 8 }}>
                    <strong>Motif du refus : </strong>{vehicle.motif_rejet}
                  </div>
                ) : null}
              </div>
              <div className="vehicle-foot">
                <div className="table-actions">
                  {vehicle.statut_verification !== 'VERIFIED' ? (
                    <button
                      type="button"
                      className="tbtn success"
                      onClick={() => verify(vehicle)}
                      disabled={busyId === vehicle.id}
                    >
                      <CheckCircle2 size={14} /> Vérifier
                    </button>
                  ) : (
                    <Badge tone="green" dot>Vérifié</Badge>
                  )}
                  {vehicle.statut_verification !== 'REJECTED' ? (
                    <button
                      type="button"
                      className="tbtn danger"
                      onClick={() => setRejectTarget(vehicle)}
                      disabled={busyId === vehicle.id}
                    >
                      <XCircle size={14} /> Refuser
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ReasonModal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        onSubmit={reject}
        loading={busyId === rejectTarget?.id}
        title="Refuser ce véhicule ?"
        message={rejectTarget ? `${rejectTarget.marque} ${rejectTarget.modele} · ${rejectTarget.matricule} — ${rejectTarget.prenom} ${rejectTarget.nom}` : ''}
        label="Motif du refus"
        placeholder="Précisez le problème constaté (5 caractères minimum)."
        confirmLabel="Refuser le véhicule"
      />
    </>
  )
}
