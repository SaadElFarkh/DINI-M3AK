import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2, Eye, MapPin, Pencil, Plus, Power, Search, Ticket, Users,
} from 'lucide-react'
import {
  Badge, Button, Card, EmptyState, PageLoader, StatCard,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../components/ConfirmDialog'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { institutionStatusLabels } from '../../utils/labels'

export default function SuperInstitutions() {
  useDocumentTitle('Établissements')
  const { toast } = useToast()
  const confirm = useConfirm()
  const { data, loading, error, refetch } = useFetch('/admin/institutions')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState(null)
  const institutions = Array.isArray(data) ? data : []

  const counts = useMemo(() => ({
    total: institutions.length,
    active: institutions.filter((institution) => institution.statut === 'ACTIVE').length,
    inactive: institutions.filter((institution) => institution.statut !== 'ACTIVE').length,
    members: institutions.reduce((sum, institution) => sum + Number(institution.membres || 0), 0),
  }), [institutions])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return institutions
    return institutions.filter((institution) => (
      `${institution.nom} ${institution.ville}`.toLowerCase().includes(q)
    ))
  }, [institutions, search])

  const toggle = async (institution) => {
    const nextActive = institution.statut !== 'ACTIVE'
    const ok = await confirm({
      title: nextActive ? 'Réactiver cet établissement ?' : 'Désactiver cet établissement ?',
      message: nextActive
        ? `${institution.nom} redeviendra visible et ses membres pourront à nouveau se connecter.`
        : `${institution.nom} ne sera plus accessible : les comptes rattachés seront bloqués jusqu’à réactivation.`,
      confirmLabel: nextActive ? 'Réactiver' : 'Désactiver',
      tone: nextActive ? 'primary' : 'danger',
    })
    if (!ok) return
    setBusyId(institution.id)
    try {
      await api.patch(`/admin/institutions/${institution.id}/toggle`)
      toast(nextActive ? 'Établissement réactivé.' : 'Établissement désactivé.')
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
        title="Établissements"
        text="Créez et pilotez les établissements qui utilisent la plateforme."
        actions={<Button to="/admin/etablissements/nouveau" icon={Plus}>Nouvel établissement</Button>}
      />

      <div className="stat-grid">
        <StatCard label="Établissements" value={counts.total} icon={Building2} tone="dark" hint="Sur la plateforme" />
        <StatCard label="Actifs" value={counts.active} icon={Power} tone="green" hint="Accessibles aux membres" />
        <StatCard label="Inactifs" value={counts.inactive} icon={Building2} tone="red" hint="Accès suspendu" />
        <StatCard label="Membres cumulés" value={counts.members} icon={Users} tone="lime" hint="Tous établissements" />
      </div>

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Rechercher un établissement ou une ville…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="toolbar-spacer" />
        <span className="muted tiny">{filtered.length} établissement(s)</span>
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger les établissements</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement des établissements…" />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Building2}
            title={institutions.length === 0 ? 'Aucun établissement' : 'Aucun résultat'}
            text={institutions.length === 0
              ? 'Créez le premier établissement pour commencer à accueillir des membres.'
              : 'Aucun établissement ne correspond à votre recherche.'}
            action={institutions.length === 0
              ? <Button to="/admin/etablissements/nouveau" icon={Plus}>Créer un établissement</Button>
              : <Button variant="outline" onClick={() => setSearch('')}>Effacer la recherche</Button>}
          />
        </Card>
      ) : (
        <div className="grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {filtered.map((institution) => (
            <article className="institution-card" key={institution.id}>
              <div className="institution-card-head">
                <span className="institution-logo"><Building2 size={22} /></span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3>{institution.nom}</h3>
                  <span><MapPin size={11} style={{ verticalAlign: '-1px' }} /> {institution.ville}</span>
                </div>
                <Badge tone={institution.statut === 'ACTIVE' ? 'green' : 'grey'} dot>
                  {institutionStatusLabels[institution.statut] || institution.statut}
                </Badge>
              </div>
              <div className="institution-card-body">
                <div><strong>{institution.membres}</strong><span>membres</span></div>
                <div><strong>{institution.trajets}</strong><span>trajets</span></div>
                <div><strong>{institution.reservations}</strong><span>réservations</span></div>
              </div>
              <div className="institution-card-foot">
                <div className="table-actions">
                  <Link to={`/admin/etablissements/${institution.id}`} className="tbtn" title="Consulter">
                    <Eye size={14} /> Détails
                  </Link>
                  <Link to={`/admin/etablissements/${institution.id}/modifier`} className="tbtn" title="Modifier">
                    <Pencil size={14} /> Modifier
                  </Link>
                </div>
                <button
                  type="button"
                  className={`tbtn ${institution.statut === 'ACTIVE' ? 'danger' : 'success'}`}
                  onClick={() => toggle(institution)}
                  disabled={busyId === institution.id}
                  title={institution.statut === 'ACTIVE' ? 'Désactiver' : 'Réactiver'}
                >
                  <Power size={14} /> {institution.statut === 'ACTIVE' ? 'Désactiver' : 'Réactiver'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="muted tiny" style={{ marginTop: 16 }}>
        <Ticket size={12} style={{ verticalAlign: '-2px', marginInlineEnd: 4 }} />
        Désactiver un établissement bloque l’accès de ses membres sans supprimer leurs données.
      </p>
    </>
  )
}
