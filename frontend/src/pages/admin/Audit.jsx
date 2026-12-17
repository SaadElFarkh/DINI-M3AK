import { useState } from 'react'
import { ScrollText, Search } from 'lucide-react'
import {
  Button, Card, EmptyState, PageLoader, Pagination,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import AuditTrail from '../../components/AuditTrail'
import InstitutionScopeSelect from '../../components/InstitutionScopeSelect'
import { useFetch, useDebounce } from '../../hooks/useFetch'
import { useAuth } from '../../context/AuthContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

export default function AdminAudit() {
  useDocumentTitle('Journal d’audit')
  const { isAdmin } = useAuth()
  const [institution, setInstitution] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounce(search, 350)

  const url = `/admin/audit?action=${encodeURIComponent(q)}${institution ? `&institution_id=${institution}` : ''}&page=${page}&per_page=20`
  const { data, meta, loading, error, refetch } = useFetch(url, [url])
  const rows = Array.isArray(data) ? data : []

  const goPage = (value) => {
    setPage(value)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      <PageHeader
        title={isAdmin ? 'Journal d’audit global' : 'Journal d’audit'}
        text={isAdmin
          ? 'Historique de toutes les actions administratives réalisées sur la plateforme.'
          : 'Historique des actions réalisées par votre établissement.'}
      />

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Filtrer par type d’action (ex. TRIP, MEMBER, VEHICLE)…"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
          />
        </div>
        <InstitutionScopeSelect value={institution} onChange={(value) => { setInstitution(value); setPage(1) }} />
        <div className="toolbar-spacer" />
        <span className="muted tiny">{meta?.total || 0} action(s)</span>
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger le journal</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement du journal…" />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={ScrollText}
            title="Aucune action enregistrée"
            text={search ? 'Aucune action ne correspond à ce filtre.' : 'Les actions administratives apparaîtront ici.'}
            action={search ? <Button variant="outline" onClick={() => setSearch('')}>Effacer le filtre</Button> : null}
          />
        </Card>
      ) : (
        <>
          <Card className="card-pad">
            <AuditTrail rows={rows} showInstitution={isAdmin} />
          </Card>
          <Pagination meta={meta} onPage={goPage} />
          <p className="muted tiny" style={{ marginTop: 12 }}>
            Les entrées du journal sont immuables et conservées pour la traçabilité des décisions administratives.
          </p>
        </>
      )}
    </>
  )
}
