import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  BadgeCheck, Filter, Search, UserRound, Users,
} from 'lucide-react'
import {
  Avatar, Badge, Button, Card, EmptyState, PageLoader, Pagination, Select, StatusBadge,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import InstitutionScopeSelect from '../../components/InstitutionScopeSelect'
import { useFetch, useDebounce } from '../../hooks/useFetch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { categoryOptions, roleLabels, roleTones } from '../../utils/labels'
import { formatDate } from '../../utils/format'

const STATUS_OPTIONS = [
  { value: '', label: 'Tous les statuts' },
  { value: 'ACTIVE', label: 'Actifs' },
  { value: 'PENDING', label: 'En attente' },
  { value: 'SUSPENDED', label: 'Suspendus' },
  { value: 'REJECTED', label: 'Refusés' },
]

const ROLE_OPTIONS = [
  { value: '', label: 'Tous les rôles' },
  { value: 'MEMBER', label: 'Membres' },
  { value: 'CONDUCTOR', label: 'Conducteurs' },
  { value: 'ADMIN', label: 'Administrateurs' },
]

export default function AdminMembers() {
  useDocumentTitle('Membres')
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') || '')
  const [statut, setStatut] = useState(params.get('statut') || '')
  const [categorie, setCategorie] = useState(params.get('categorie') || '')
  const [role, setRole] = useState(params.get('role') || '')
  const [institution, setInstitution] = useState(params.get('institution_id') || '')
  const [page, setPage] = useState(1)
  const q = useDebounce(search, 350)

  useEffect(() => {
    const next = new URLSearchParams()
    if (q) next.set('search', q)
    if (statut) next.set('statut', statut)
    if (categorie) next.set('categorie', categorie)
    if (role) next.set('role', role)
    if (institution) next.set('institution_id', institution)
    setParams(next, { replace: true })
  }, [q, statut, categorie, role, institution, setParams])

  const url = `/admin/users?search=${encodeURIComponent(q)}&statut=${statut}&categorie=${categorie}&role=${role}${institution ? `&institution_id=${institution}` : ''}&page=${page}&per_page=15`
  const { data, meta, loading, error, refetch } = useFetch(url, [url])
  const members = Array.isArray(data) ? data : []

  const reset = () => {
    setSearch('')
    setStatut('')
    setCategorie('')
    setRole('')
    setInstitution('')
    setPage(1)
  }

  const hasFilters = Boolean(q || statut || categorie || role || institution)

  return (
    <>
      <PageHeader
        title="Membres"
        text="Recherchez, vérifiez et gérez les comptes rattachés à votre établissement."
        actions={<Button to="/admin/conducteurs" variant="outline" icon={BadgeCheck}>Demandes conducteur</Button>}
      />

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Nom, e-mail, identifiant…"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
          />
        </div>
        <div className="toolbar-field">
          <Select value={statut} onChange={(event) => { setStatut(event.target.value); setPage(1) }}>
            {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </div>
        <div className="toolbar-field">
          <Select value={categorie} onChange={(event) => { setCategorie(event.target.value); setPage(1) }}>
            <option value="">Toutes les catégories</option>
            {categoryOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </div>
        <div className="toolbar-field">
          <Select value={role} onChange={(event) => { setRole(event.target.value); setPage(1) }}>
            {ROLE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </div>
        <InstitutionScopeSelect value={institution} onChange={(value) => { setInstitution(value); setPage(1) }} />
        {hasFilters ? <Button variant="ghost" size="sm" onClick={reset}>Réinitialiser</Button> : null}
        <div className="toolbar-spacer" />
        <span className="muted tiny">{meta?.total || 0} membre(s)</span>
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger les membres</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement des membres…" />
      ) : members.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="Aucun membre trouvé"
            text={hasFilters ? 'Aucun compte ne correspond à ces filtres.' : 'Les membres de votre établissement apparaîtront ici.'}
            action={hasFilters ? <Button variant="outline" onClick={reset}>Effacer les filtres</Button> : null}
          />
        </Card>
      ) : (
        <>
          <Card>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Membre</th>
                    <th>Identifiant</th>
                    <th>Rôles</th>
                    <th>Catégorie</th>
                    <th>Note</th>
                    <th>Statut</th>
                    <th>Inscription</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {members.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <div className="cell-user">
                          <Avatar size={36} user={member} />
                          <div>
                            <strong>{member.prenom} {member.nom}</strong>
                            <span>{member.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="tiny">{member.identifiant_membre || '—'}</td>
                      <td>
                        <div className="row-wrap" style={{ gap: 4 }}>
                          {(member.roles || []).map((item) => (
                            <span key={item} className={`role-pill ${item === 'CONDUCTOR' ? 'driver' : item === 'ADMIN' ? 'admin' : ''}`}>
                              {roleLabels[item] || item}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="tiny">{categoryOptions.find((option) => option.value === member.categorie)?.label || member.categorie}</td>
                      <td className="num">
                        {Number(member.note_moyenne || 0).toFixed(1)}
                        <div className="tiny muted">{member.driver_status ? roleLabels.DRIVER : '—'}</div>
                      </td>
                      <td><StatusBadge status={member.account_status} /></td>
                      <td className="tiny">{formatDate(member.created_at)}</td>
                      <td>
                        <div className="table-actions">
                          <Link className="tbtn" to={`/admin/membres/${member.id}`}>Détails</Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Pagination meta={meta} onPage={setPage} />
          <p className="muted tiny" style={{ marginTop: 12 }}>
            <Filter size={12} style={{ verticalAlign: '-2px', marginInlineEnd: 4 }} />
            Cliquez sur « Détails » pour modifier le statut, les rôles et consulter l’activité d’un membre.
          </p>
        </>
      )}
    </>
  )
}
