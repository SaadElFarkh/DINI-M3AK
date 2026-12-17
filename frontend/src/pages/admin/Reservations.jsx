import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, Eye, Search, Ticket } from 'lucide-react'
import {
  Avatar, Badge, Button, Card, EmptyState, PageLoader, Pagination, StatusBadge, Tabs,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import InstitutionScopeSelect from '../../components/InstitutionScopeSelect'
import { useFetch, useDebounce } from '../../hooks/useFetch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate, formatTime, money } from '../../utils/format'

const TABS = [
  { value: 'ALL', label: 'Toutes' },
  { value: 'PENDING', label: 'En attente' },
  { value: 'ACCEPTED', label: 'Acceptées' },
  { value: 'COMPLETED', label: 'Terminées' },
  { value: 'REJECTED', label: 'Refusées' },
  { value: 'CANCELLED', label: 'Annulées' },
]

export default function AdminReservations() {
  useDocumentTitle('Réservations')
  const [institution, setInstitution] = useState('')
  const [statut, setStatut] = useState('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounce(search, 350)

  const url = `/admin/reservations?statut=${statut}&q=${encodeURIComponent(q)}${institution ? `&institution_id=${institution}` : ''}&page=${page}&per_page=15`
  const { data, meta, loading, error, refetch } = useFetch(url, [url])
  const reservations = Array.isArray(data) ? data : []

  const changeTab = (value) => {
    setStatut(value)
    setPage(1)
  }

  const goPage = (value) => {
    setPage(value)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      <PageHeader
        title="Réservations"
        text="Consultez l’ensemble des réservations et leur statut dans le périmètre."
        actions={<Button to="/admin/trajets" variant="outline" icon={ClipboardList}>Voir les trajets</Button>}
      />

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Rechercher un passager, un e-mail ou un trajet…"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
          />
        </div>
        <InstitutionScopeSelect value={institution} onChange={(value) => { setInstitution(value); setPage(1); setStatut('ALL') }} />
        <div className="toolbar-spacer" />
        <span className="muted tiny">{meta?.total || 0} réservation(s)</span>
      </div>

      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <Tabs tabs={TABS} active={statut} onChange={changeTab} />
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger les réservations</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement des réservations…" />
      ) : reservations.length === 0 ? (
        <Card>
          <EmptyState
            icon={Ticket}
            title="Aucune réservation dans cette catégorie"
            text="Les réservations effectuées par les membres apparaîtront ici."
          />
        </Card>
      ) : (
        <>
          <Card>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Passager</th>
                    <th>Trajet</th>
                    <th>Conducteur</th>
                    <th>Places</th>
                    <th>Prix</th>
                    <th>Confirmation</th>
                    <th>Statut</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {reservations.map((reservation) => (
                    <tr key={reservation.id}>
                      <td>
                        <div className="cell-user">
                          <Avatar
                            size={34}
                            user={{
                              photo: reservation.passager_photo,
                              prenom: reservation.passager_prenom,
                              nom: reservation.passager_nom,
                            }}
                          />
                          <div>
                            <strong>{reservation.passager_prenom} {reservation.passager_nom}</strong>
                            <span>{reservation.passager_email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="route-cell">
                          <strong>{reservation.depart} → {reservation.destination}</strong>
                          <span>
                            {formatDate(reservation.date_depart)} · {formatTime(reservation.heure_depart)}
                          </span>
                          {reservation.institution_nom ? <span className="tiny muted">{reservation.institution_nom}</span> : null}
                        </div>
                      </td>
                      <td className="tiny">{reservation.conducteur_prenom} {reservation.conducteur_nom}</td>
                      <td className="num">{reservation.nombre_places}</td>
                      <td className="num">{money(reservation.prix)}</td>
                      <td>
                        {reservation.confirmation_statut
                          ? <StatusBadge status={reservation.confirmation_statut} />
                          : <Badge tone="grey">—</Badge>}
                      </td>
                      <td><StatusBadge status={reservation.statut} /></td>
                      <td>
                        <div className="table-actions">
                          <Link to={`/trajets/${reservation.trip_id}`} className="tbtn" title="Voir le trajet">
                            <Eye size={14} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Pagination meta={meta} onPage={goPage} />
          <p className="muted tiny" style={{ marginTop: 12 }}>
            Les réservations sont gérées par les conducteurs. En cas de litige, ouvrez le trajet concerné
            et contactez les parties ou annulez le trajet si nécessaire.
          </p>
        </>
      )}
    </>
  )
}
