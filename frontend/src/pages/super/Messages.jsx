import { useMemo, useState } from 'react'
import {
  Archive, ArchiveRestore, CheckCheck, Mail, MailOpen, Search,
} from 'lucide-react'
import {
  Badge, Button, Card, EmptyState, PageLoader, Pagination, StatCard, Tabs,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useFetch, useDebounce } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDateTime } from '../../utils/format'
import { contactStatusLabels } from '../../utils/labels'

const TABS = [
  { value: 'ALL', label: 'Tous' },
  { value: 'NEW', label: 'Nouveaux' },
  { value: 'READ', label: 'Lus' },
  { value: 'ARCHIVED', label: 'Archivés' },
]

const TONES = { NEW: 'lime', READ: 'blue', ARCHIVED: 'grey' }

export default function SuperMessages() {
  useDocumentTitle('Messages de contact')
  const { toast } = useToast()
  const [statut, setStatut] = useState('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [busyId, setBusyId] = useState(null)
  const q = useDebounce(search, 350)

  const url = `/admin/messages?statut=${statut}&q=${encodeURIComponent(q)}&page=${page}&per_page=15`
  const { data, meta, loading, error, refetch } = useFetch(url, [url])
  const messages = Array.isArray(data) ? data : []
  const newCount = meta?.new_count || 0

  const counts = useMemo(() => ({
    total: meta?.total || messages.length,
    current: messages.length,
  }), [meta, messages])

  const changeTab = (value) => {
    setStatut(value)
    setPage(1)
  }

  const goPage = (value) => {
    setPage(value)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const update = async (message, next) => {
    setBusyId(message.id)
    try {
      await api.patch(`/admin/messages/${message.id}`, { statut: next })
      toast(
        next === 'READ'
          ? 'Message marqué comme lu.'
          : next === 'ARCHIVED'
            ? 'Message archivé.'
            : 'Message remis dans la boîte de réception.',
      )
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
        title="Messages de contact"
        text="Consultez les messages envoyés via le formulaire de contact public et traitez-les."
        actions={newCount > 0
          ? <Badge tone="lime" dot>{newCount} nouveau(x)</Badge>
          : <Badge tone="grey" dot>Aucun nouveau</Badge>}
      />

      <div className="stat-grid">
        <StatCard label="Nouveaux" value={newCount} icon={Mail} tone="lime" hint="À traiter" />
        <StatCard label="Messages affichés" value={counts.current} icon={MailOpen} tone="dark" hint="Cette page" />
        <StatCard label="Total (filtre)" value={counts.total} icon={CheckCheck} tone="blue" hint="Selon le filtre actif" />
      </div>

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Rechercher par nom, e-mail, sujet ou contenu…"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
          />
        </div>
        <div className="toolbar-spacer" />
        <span className="muted tiny">{meta?.total || 0} message(s)</span>
      </div>

      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <Tabs tabs={TABS} active={statut} onChange={changeTab} />
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger les messages</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement des messages…" />
      ) : messages.length === 0 ? (
        <Card>
          <EmptyState
            icon={Mail}
            title={search ? 'Aucun message trouvé' : 'Aucun message dans cette catégorie'}
            text={search
              ? 'Aucun message ne correspond à votre recherche.'
              : 'Les messages envoyés depuis le formulaire de contact apparaîtront ici.'}
            action={search ? <Button variant="outline" onClick={() => setSearch('')}>Effacer la recherche</Button> : null}
          />
        </Card>
      ) : (
        <>
          <div className="stack">
            {messages.map((message) => (
              <article className={`message-card ${message.statut === 'NEW' ? 'unread' : ''}`} key={message.id}>
                <div className="message-head">
                  <div style={{ minWidth: 0 }}>
                    <strong>{message.sujet || 'Sans sujet'}</strong>
                    <span style={{ display: 'block', marginTop: 2 }}>
                      {message.nom} · {message.email}
                    </span>
                  </div>
                  <Badge tone={TONES[message.statut] || 'grey'} dot>
                    {contactStatusLabels[message.statut] || message.statut}
                  </Badge>
                </div>

                <p>{message.message}</p>

                <div className="message-foot">
                  <time>{formatDateTime(message.created_at)}</time>
                  <div className="row-wrap" style={{ gap: 8 }}>
                    {message.statut !== 'READ' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        icon={MailOpen}
                        loading={busyId === message.id}
                        onClick={() => update(message, 'READ')}
                      >
                        Marquer comme lu
                      </Button>
                    ) : null}
                    {message.statut !== 'NEW' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={Mail}
                        disabled={busyId === message.id}
                        onClick={() => update(message, 'NEW')}
                      >
                        Marquer non lu
                      </Button>
                    ) : null}
                    {message.statut !== 'ARCHIVED' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={Archive}
                        disabled={busyId === message.id}
                        onClick={() => update(message, 'ARCHIVED')}
                      >
                        Archiver
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={ArchiveRestore}
                        disabled={busyId === message.id}
                        onClick={() => update(message, 'READ')}
                      >
                        Désarchiver
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          <Pagination meta={meta} onPage={goPage} />
          <p className="muted tiny" style={{ marginTop: 12 }}>
            Pour répondre à un message, écrivez directement à l’adresse e-mail indiquée par l’expéditeur.
          </p>
        </>
      )}
    </>
  )
}
