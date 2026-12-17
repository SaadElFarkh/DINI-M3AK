import { useState } from 'react'
import {
  Eye, EyeOff, MessageSquareQuote, Search, Star,
} from 'lucide-react'
import {
  Avatar, Badge, Button, Card, EmptyState, PageLoader, Pagination, Rating, Select,
  StatCard, StatusBadge, Tabs,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import InstitutionScopeSelect from '../../components/InstitutionScopeSelect'
import { useFetch, useDebounce } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate } from '../../utils/format'

const TABS = [
  { value: 'ALL', label: 'Tous' },
  { value: 'VISIBLE', label: 'Visibles' },
  { value: 'HIDDEN', label: 'Masqués' },
]

export default function AdminReviews() {
  useDocumentTitle('Avis')
  const { toast } = useToast()
  const [institution, setInstitution] = useState('')
  const [statut, setStatut] = useState('ALL')
  const [note, setNote] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [busyId, setBusyId] = useState(null)
  const q = useDebounce(search, 350)

  const url = `/admin/reviews?statut=${statut === 'ALL' ? '' : statut}${note ? `&note=${note}` : ''}&q=${encodeURIComponent(q)}${institution ? `&institution_id=${institution}` : ''}&page=${page}&per_page=15`
  const { data, meta, loading, error, refetch } = useFetch(url, [url])
  const reviews = Array.isArray(data) ? data : []
  const stats = meta?.stats || { total: 0, moyenne: 0, masques: 0 }

  const changeTab = (value) => {
    setStatut(value)
    setPage(1)
  }

  const goPage = (value) => {
    setPage(value)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const moderate = async (review) => {
    const next = review.statut === 'HIDDEN' ? 'VISIBLE' : 'HIDDEN'
    setBusyId(review.id)
    try {
      await api.patch(`/admin/reviews/${review.id}/moderate`, { statut: next })
      toast(next === 'HIDDEN' ? 'Avis masqué. Il n’apparaît plus publiquement.' : 'Avis republié.')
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
        title="Avis"
        text="Modérez les évaluations laissées après les trajets et préservez la qualité des échanges."
      />

      <div className="stat-grid">
        <StatCard label="Avis" value={stats.total || 0} icon={MessageSquareQuote} tone="dark" hint="Toutes évaluations" />
        <StatCard label="Note moyenne" value={Number(stats.moyenne || 0).toFixed(1)} icon={Star} tone="amber" hint="Sur 5 étoiles" />
        <StatCard label="Visibles" value={Math.max(0, Number(stats.total || 0) - Number(stats.masques || 0))} icon={Eye} tone="green" hint="Publiés" />
        <StatCard label="Masqués" value={stats.masques || 0} icon={EyeOff} tone="red" hint="Retirés du public" />
      </div>

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Rechercher un auteur, une cible ou un commentaire…"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
          />
        </div>
        <div className="toolbar-field">
          <Select value={note} onChange={(event) => { setNote(event.target.value); setPage(1) }} aria-label="Filtrer par note">
            <option value="">Toutes les notes</option>
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>{value} étoile{value > 1 ? 's' : ''}</option>
            ))}
          </Select>
        </div>
        <InstitutionScopeSelect value={institution} onChange={(value) => { setInstitution(value); setPage(1); setStatut('ALL') }} />
        <div className="toolbar-spacer" />
        <span className="muted tiny">{meta?.total || 0} avis</span>
      </div>

      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <Tabs tabs={TABS} active={statut} onChange={changeTab} />
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger les avis</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement des avis…" />
      ) : reviews.length === 0 ? (
        <Card>
          <EmptyState
            icon={Star}
            title="Aucun avis dans cette catégorie"
            text="Les évaluations laissées par les passagers et conducteurs apparaîtront ici."
          />
        </Card>
      ) : (
        <>
          <div className="stack">
            {reviews.map((review) => (
              <Card className="card-pad" key={review.id}>
                <div className="review-head">
                  <Avatar
                    size={42}
                    user={{
                      photo: review.auteur_photo,
                      prenom: review.auteur_prenom,
                      nom: review.auteur_nom,
                    }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div className="row-wrap" style={{ gap: 8 }}>
                      <strong>{review.auteur_prenom} {review.auteur_nom}</strong>
                      {review.statut === 'HIDDEN' ? <Badge tone="red">Masqué</Badge> : null}
                    </div>
                    <span className="muted small">
                      à propos de {review.cible_prenom} {review.cible_nom}
                    </span>
                  </div>
                  <Rating value={review.note} size={14} />
                </div>

                <p className="prose" style={{ marginTop: 12, fontSize: 13 }}>
                  {review.commentaire || 'Aucun commentaire laissé.'}
                </p>

                <div className="row-between" style={{ marginTop: 12, flexWrap: 'wrap', gap: 10 }}>
                  <div className="row-wrap muted tiny" style={{ gap: 14 }}>
                    <span className="review-trip">{review.depart} → {review.destination}</span>
                    <span>Trajet du {formatDate(review.date_depart)}</span>
                    <span>Publié le {formatDate(review.date_evaluation)}</span>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <StatusBadge status={review.statut} />
                    <Button
                      size="sm"
                      variant={review.statut === 'HIDDEN' ? 'outline' : 'danger'}
                      icon={review.statut === 'HIDDEN' ? Eye : EyeOff}
                      loading={busyId === review.id}
                      onClick={() => moderate(review)}
                    >
                      {review.statut === 'HIDDEN' ? 'Republier' : 'Masquer'}
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <Pagination meta={meta} onPage={goPage} />
        </>
      )}
    </>
  )
}
