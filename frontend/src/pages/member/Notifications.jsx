import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell, Car, CheckCheck, CheckCircle2, Clock3, Mail, MessageSquareWarning, Star, Ticket, Trash2,
} from 'lucide-react'
import {
  Button, EmptyState, PageLoader, Pagination, Tabs,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { relativeTime } from '../../utils/format'

const ICONS = {
  RESERVATION_NEW: Ticket,
  RESERVATION_ACCEPTED: CheckCircle2,
  RESERVATION_REJECTED: MessageSquareWarning,
  RESERVATION_CANCELLED: MessageSquareWarning,
  REVIEW_RECEIVED: Star,
  TRIP_REMINDER: Clock3,
  TRIP_UPDATED: Clock3,
  REPORT_TARGET: MessageSquareWarning,
  REPORT_NEW: MessageSquareWarning,
  DRIVER_APPLICATION: Car,
  DRIVER_VERIFIED: CheckCircle2,
  VEHICLE_MISMATCH: MessageSquareWarning,
  PASSWORD_CHANGED: Mail,
  ANNOUNCEMENT: Bell,
}

export default function Notifications() {
  useDocumentTitle('Notifications')
  const { toast } = useToast()
  const navigate = useNavigate()
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)

  const url = `/notifications?per_page=20&page=${page}${unreadOnly ? '&unread=1' : ''}`
  const { data, meta, loading, error, refetch } = useFetch(url, [url])

  const list = Array.isArray(data) ? data : []
  const unreadCount = meta?.unread_count || 0

  const changeTab = (value) => {
    setUnreadOnly(value === 'unread')
    setPage(1)
  }

  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all')
      toast('Toutes les notifications sont marquées comme lues.')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const open = async (item) => {
    try {
      if (!Number(item.is_read)) {
        await api.patch(`/notifications/${item.id}/read`)
      }
    } catch {
      /* navigation still works */
    }
    if (item.lien) {
      navigate(item.lien.replace(/^\/member(\/|$)/, '/membre$1'))
    } else {
      refetch()
    }
  }

  const remove = async (event, item) => {
    event.stopPropagation()
    try {
      await api.delete(`/notifications/${item.id}`)
      toast('Notification supprimée.')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        text="Retrouvez les nouvelles de vos réservations, trajets et de votre établissement."
        actions={(
          <Button variant="outline" icon={CheckCheck} onClick={markAll} disabled={!unreadCount}>
            Tout marquer comme lu
          </Button>
        )}
      />

      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <Tabs
          tabs={[
            { value: 'all', label: 'Toutes' },
            { value: 'unread', label: 'Non lues', count: unreadCount },
          ]}
          active={unreadOnly ? 'unread' : 'all'}
          onChange={changeTab}
        />
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger vos notifications</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement de vos notifications…" />
      ) : list.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={Bell}
            title={unreadOnly ? 'Aucune notification non lue' : 'Aucune notification'}
            text="Vous serez informé ici dès qu’une réservation, un trajet ou un signalement évolue."
          />
        </div>
      ) : (
        <div className="panel">
          <div className="notif-list">
            {list.map((item) => {
              const Icon = ICONS[item.type] || Bell
              return (
                <div
                  key={item.id}
                  className={`notif-item ${Number(item.is_read) ? '' : 'unread'}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => open(item)}
                  onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && open(item)}
                  style={{ cursor: item.lien ? 'pointer' : 'default' }}
                >
                  <span className="notif-type"><Icon size={17} /></span>
                  <div className="notif-body">
                    <strong>{item.titre}</strong>
                    <p>{item.message}</p>
                    <time>{relativeTime(item.created_at)}</time>
                  </div>
                  <div className="notif-actions">
                    {!Number(item.is_read) ? (
                      <button
                        type="button"
                        title="Marquer comme lue"
                        aria-label="Marquer comme lue"
                        onClick={async (event) => {
                          event.stopPropagation()
                          try {
                            await api.patch(`/notifications/${item.id}/read`)
                            refetch()
                          } catch (err) {
                            toast(err.message, 'error')
                          }
                        }}
                      >
                        <CheckCircle2 size={15} />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="danger"
                      title="Supprimer"
                      aria-label="Supprimer la notification"
                      onClick={(event) => remove(event, item)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <Pagination meta={meta} onPage={setPage} />
    </>
  )
}
