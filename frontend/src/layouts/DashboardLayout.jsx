
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Search, Ticket, Star, Flag, Bell, User, Car, PlusCircle, Inbox,
  Map, ShieldCheck, Users, GraduationCap, ClipboardList, MessageSquareWarning, Gauge,
  ScrollText, Building2, Megaphone, Globe2, Settings, Mail, ChevronDown, LogOut,
  Menu, X, HelpCircle, ArrowUpRight, CheckCheck, Trash2, Sparkles, UserCog, Route,
} from 'lucide-react'
import { Logo } from '../components/Logo'
import { Avatar } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18nContext'
import { useToast } from '../context/ToastContext'
import { useConfirm } from '../components/ConfirmDialog'
import api from '../api/client'
import { relativeTime } from '../utils/format'

const NAV = {
  member: [
    {
      label: 'Mon espace',
      items: [
        { to: '/membre', label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
        { to: '/membre/rechercher', label: 'Rechercher un trajet', icon: Search },
        { to: '/membre/reservations', label: 'Mes réservations', icon: Ticket },
        { to: '/membre/evaluations', label: 'Mes évaluations', icon: Star },
        { to: '/membre/signalements', label: 'Mes signalements', icon: Flag },
        { to: '/membre/notifications', label: 'Notifications', icon: Bell },
      ],
    },
    {
      label: 'Compte',
      items: [
        { to: '/membre/profil', label: 'Mon profil', icon: User },
        { to: '/membre/devenir-conducteur', label: 'Devenir conducteur', icon: Car },
      ],
    },
  ],

  driver: [
    {
      label: 'Conducteur',
      items: [
        { to: '/conducteur', label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
        { to: '/conducteur/trajets', label: 'Mes trajets', icon: Route },
        { to: '/conducteur/trajets/nouveau', label: 'Nouveau trajet', icon: PlusCircle },
        { to: '/conducteur/demandes', label: 'Demandes', icon: Inbox, countKey: 'pending' },
        { to: '/conducteur/vehicules', label: 'Mes véhicules', icon: Car },
        { to: '/conducteur/avis', label: 'Avis reçus', icon: Star },
      ],
    },
    {
      label: 'Passager',
      items: [
        { to: '/membre', label: 'Mon espace passager', icon: User },
        { to: '/membre/reservations', label: 'Mes réservations', icon: Ticket },
        { to: '/membre/notifications', label: 'Notifications', icon: Bell },
      ],
    },
  ],

  admin: [
    {
      label: 'Pilotage',
      items: [
        { to: '/admin', label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
        { to: '/admin/membres', label: 'Membres', icon: Users, countKey: 'pendingMembers' },
        { to: '/admin/conducteurs', label: 'Conducteurs', icon: UserCog },
        { to: '/admin/vehicules', label: 'Véhicules', icon: Car },
      ],
    },
    {
      label: 'Activité',
      items: [
        { to: '/admin/trajets', label: 'Trajets', icon: Map },
        { to: '/admin/reservations', label: 'Réservations', icon: ClipboardList },
        { to: '/admin/signalements', label: 'Signalements', icon: MessageSquareWarning, countKey: 'reports' },
        { to: '/admin/avis', label: 'Avis', icon: Star },
        { to: '/admin/audit', label: "Journal d'audit", icon: ScrollText },
      ],
    },
    {
      label: 'Plateforme',
      items: [
        { to: '/admin/etablissements', label: 'Établissements', icon: Building2 },
        { to: '/admin/annonces', label: 'Annonces', icon: Megaphone },
        { to: '/admin/messages', label: 'Messages', icon: Mail, countKey: 'messages' },
        { to: '/admin/parametres', label: 'Paramètres', icon: Settings },
      ],
    },
  ],
}

const ROLE_META = {
  member: { label: 'Espace passager', icon: User },
  driver: { label: 'Espace conducteur', icon: Car },
  admin: { label: 'Administration', icon: ShieldCheck },
}

function areaFromPath(pathname) {
  if (pathname.startsWith('/admin')) return 'admin'
  if (pathname.startsWith('/conducteur')) return 'driver'
  return 'member'
}

function findLabel(nav, pathname) {
  let best = null

  nav.forEach((group) =>
    group.items.forEach((item) => {
      if (item.to === pathname) best = item.label
    }),
  )

  if (best) return best

  const flat = nav
    .flatMap((group) => group.items)
    .sort((a, b) => b.to.length - a.to.length)

  const match = flat.find(
    (item) => pathname.startsWith(item.to) && item.to !== '/',
  )

  return match?.label || 'DINI M3AK'
}

export default function DashboardLayout() {
  const { user, logout, homePath } = useAuth()
  const { t, lang, toggle } = useI18n()
  const { toast } = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const location = useLocation()

  const area = areaFromPath(location.pathname)
  const nav = NAV[area]
  const roleMeta = ROLE_META[area]
  const RoleIcon = roleMeta.icon
  const title = findLabel(nav, location.pathname)

  const [drawer, setDrawer] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [notifications, setNotifications] = useState([])
  const [loadingNotif, setLoadingNotif] = useState(false)
  const [counts, setCounts] = useState({})

  const navigateRef = useRef(navigate)
  navigateRef.current = navigate

  const initialsName =
    `${user?.prenom || ''} ${user?.nom || ''}`.trim() || user?.email || ''

  useEffect(() => {
    setDrawer(false)
    setNotifOpen(false)
    setUserOpen(false)
  }, [location.pathname])

  // Charger le nombre de notifications non lues.
  useEffect(() => {
    if (!user) return undefined

    let active = true

    const load = async () => {
      try {
        const response = await api.get('/notifications/unread-count')

        if (active) {
          setUnread(response.data?.count || 0)
        }
      } catch {
        // Erreur silencieuse.
      }
    }

    load()

    const timer = window.setInterval(load, 60000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [user])

  // Compteurs dans le menu latéral.
  useEffect(() => {
    if (!user) return undefined

    let active = true

    const loadCounts = async () => {
      const next = {}

      try {
        if (area === 'admin') {
          const [dashboard, reports] = await Promise.all([
            api.get('/admin/dashboard'),
            api.get('/admin/reports', {
              params: { statut: 'OPEN', per_page: 1 },
            }),
          ])

          next.pendingMembers = dashboard.data?.pending_members || 0
          next.reports = reports.meta?.stats?.ouverts ?? 0
          next.messages = dashboard.data?.new_messages || 0
        }

        if (area === 'driver' || user.is_driver_verified) {
          const dashboard = await api.get('/driver/dashboard')

          next.pending = dashboard.data?.pending_count || 0
        }
      } catch {
        // Les compteurs ne bloquent jamais la navigation.
      }

      if (active) {
        setCounts(next)
      }
    }

    loadCounts()

    return () => {
      active = false
    }
  }, [user, area, location.pathname])

  // Fermer les menus en cliquant à l'extérieur.
  useEffect(() => {
    const onDown = (event) => {
      if (!event.target.closest('[data-popover-root]')) {
        setNotifOpen(false)
        setUserOpen(false)
      }
    }

    document.addEventListener('mousedown', onDown)

    return () => {
      document.removeEventListener('mousedown', onDown)
    }
  }, [])

  // Ouvrir et charger les notifications.
  const openNotifications = useCallback(async () => {
    setUserOpen(false)
    setNotifOpen((current) => !current)

    if (notifOpen) return

    setLoadingNotif(true)

    try {
      const response = await api.get('/notifications', {
        params: { per_page: 6 },
      })

      setNotifications(response.data || [])
      setUnread(response.meta?.unread_count ?? unread)
    } catch {
      // Conserver les notifications déjà chargées.
    } finally {
      setLoadingNotif(false)
    }
  }, [notifOpen, unread])

  // Marquer toutes les notifications comme lues.
  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all')

      setUnread(0)

      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          is_read: 1,
        })),
      )

      toast('Toutes les notifications sont marquées comme lues.')
    } catch (error) {
      toast(error.message, 'error')
    }
  }

  // Ouvrir une notification et la marquer comme lue.
  const openNotification = async (item) => {
    try {
      if (!Number(item.is_read)) {
        await api.patch(`/notifications/${item.id}/read`)

        setUnread((value) => Math.max(0, value - 1))

        setNotifications((current) =>
          current.map((notification) =>
            notification.id === item.id
              ? { ...notification, is_read: 1 }
              : notification,
          ),
        )
      }
    } catch {
      // La navigation reste possible même si la lecture échoue.
    }

    setNotifOpen(false)

    if (item.lien) {
      navigateRef.current(
        item.lien.replace(/^\/member(\/|$)/, '/membre'),
      )
    }
  }

  // Supprimer une notification.
  const deleteNotification = async (event, item) => {
    event.stopPropagation()

    try {
      await api.delete(`/notifications/${item.id}`)

      setNotifications((current) =>
        current.filter((notification) => notification.id !== item.id),
      )

      if (!Number(item.is_read)) {
        setUnread((value) => Math.max(0, value - 1))
      }
    } catch (error) {
      toast(error.message, 'error')
    }
  }

  // Déconnexion.
  const handleLogout = async () => {
    const ok = await confirm({
      title: 'Se déconnecter ?',
      message: 'Vous devrez vous reconnecter pour accéder à votre espace.',
      confirmLabel: 'Se déconnecter',
    })

    if (!ok) return

    await logout()
    navigate('/connexion', { replace: true })
  }

  // Liens pour passer d'un espace à un autre.
  const switchLinks = useMemo(() => {
    if (!user) return []

    const links = []

    if (area !== 'member') {
      links.push({
        to: '/membre',
        label: 'Espace passager',
        icon: User,
      })
    }

    if (user.is_driver_verified && area !== 'driver') {
      links.push({
        to: '/conducteur',
        label: 'Espace conducteur',
        icon: Car,
      })
    }

    if ((user.roles || []).includes('ADMIN') && area !== 'admin') {
      links.push({
        to: '/admin',
        label: 'Administration',
        icon: ShieldCheck,
      })
    }

    return links
  }, [user, area])

  if (!user) return null

  return (
    <div className="dashboard-shell">
      <div
        className="dashboard-overlay"
        onClick={() => setDrawer(false)}
        aria-hidden="true"
      />

      <aside className="sidebar" aria-label="Navigation principale">
        <div className="sidebar-head">
          <Logo to={homePath} />

          <button
            type="button"
            className="sidebar-close"
            onClick={() => setDrawer(false)}
            aria-label="Fermer le menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-role">
          <RoleIcon size={13} />
          <span>{roleMeta.label}</span>
        </div>

        <nav className="sidebar-nav">
          {nav.map((group) => (
            <div key={group.label} className="sidebar-group">
              <span className="sidebar-label">{group.label}</span>

              {group.items.map((item) => {
                const Icon = item.icon
                const count = item.countKey ? counts[item.countKey] : 0

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      isActive
                        ? 'sidebar-link active'
                        : 'sidebar-link'
                    }
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>

                    {count ? (
                      <span className="sidebar-count">{count}</span>
                    ) : null}
                  </NavLink>
                )
              })}
            </div>
          ))}

          {switchLinks.length ? (
            <div className="sidebar-group">
              <span className="sidebar-label">Changer d'espace</span>

              {switchLinks.map((link) => {
                const Icon = link.icon

                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="sidebar-link"
                  >
                    <Icon size={17} />
                    <span>{link.label}</span>
                    <ArrowUpRight
                      size={13}
                      style={{
                        marginInlineStart: 'auto',
                        opacity: 0.5,
                      }}
                    />
                  </Link>
                )
              })}
            </div>
          ) : null}
        </nav>

        <div className="sidebar-foot">
          <Link to="/membre/profil" className="sidebar-user">
            <Avatar user={user} size={36} />

            <div style={{ minWidth: 0 }}>
              <strong>{initialsName}</strong>
              <span>{user.institution?.nom || user.email}</span>
            </div>
          </Link>
        </div>
      </aside>

      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <button
            type="button"
            className="topbar-btn topbar-menu"
            onClick={() => setDrawer(true)}
            aria-label="Ouvrir le menu"
          >
            <Menu size={19} />
          </button>

          <div className="topbar-title">
            <h1>{title}</h1>
            <span>
              {user.institution?.nom || 'DINI M3AK'} · {roleMeta.label}
            </span>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="topbar-btn topbar-lang"
              onClick={toggle}
              title="Changer de langue"
            >
              <Globe2 size={16} />
              <span>{lang === 'fr' ? 'AR' : 'FR'}</span>
            </button>

            {/* Notifications */}
            <div className="popover-wrap" data-popover-root>
              <button
                type="button"
                className="topbar-btn"
                onClick={openNotifications}
                aria-label="Notifications"
                aria-expanded={notifOpen}
              >
                <Bell size={18} />

                {unread > 0 ? (
                  <span className="unread-dot">
                    {unread > 99 ? '99+' : unread}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div
                  className="popover"
                  role="dialog"
                  aria-label="Notifications"
                >
                  <div className="popover-head">
                    <span>Notifications</span>

                    <button
                      type="button"
                      onClick={markAll}
                      disabled={!unread}
                    >
                      Tout marquer lu
                    </button>
                  </div>

                  <div className="popover-list">
                    {loadingNotif ? (
                      <div className="popover-item">
                        <div className="popover-dot" />
                        <div>
                          <strong>Chargement…</strong>
                        </div>
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="popover-item">
                        <div
                          className="popover-dot"
                          style={{ background: 'var(--line)' }}
                        />

                        <div>
                          <strong>Aucune notification</strong>
                          <p>Vous êtes à jour.</p>
                        </div>
                      </div>
                    ) : (
                      notifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="popover-item"
                          onClick={() => openNotification(item)}
                        >
                          <span
                            className="popover-dot"
                            style={{
                              opacity: Number(item.is_read) ? 0 : 1,
                            }}
                          />

                          <div
                            style={{
                              flex: 1,
                              minWidth: 0,
                            }}
                          >
                            <strong>{item.titre}</strong>
                            <p>{item.message}</p>
                            <time>
                              {relativeTime(item.created_at, lang)}
                            </time>
                          </div>

                          <span
                            role="button"
                            tabIndex={0}
                            className="notif-actions"
                            onClick={(event) =>
                              deleteNotification(event, item)
                            }
                            onKeyDown={(event) =>
                              event.key === 'Enter' &&
                              deleteNotification(event, item)
                            }
                            aria-label="Supprimer"
                            style={{ alignSelf: 'center' }}
                          >
                            <Trash2 size={13} />
                          </span>
                        </button>
                      ))
                    )}
                  </div>

                  <div className="popover-foot">
                    <Link
                      to="/membre/notifications"
                      onClick={() => setNotifOpen(false)}
                    >
                      Voir toutes les notifications
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Menu utilisateur */}
            <div className="popover-wrap" data-popover-root>
              <button
                type="button"
                className="topbar-btn topbar-avatar-btn"
                onClick={() => {
                  setUserOpen((value) => !value)
                  setNotifOpen(false)
                }}
              >
                <Avatar user={user} size={32} />
                <span>{user.prenom}</span>
                <ChevronDown size={13} />
              </button>

              {userOpen ? (
                <div className="popover popover-user" role="menu">
                  <div className="popover-user-head">
                    <Avatar user={user} size={38} />

                    <div style={{ minWidth: 0 }}>
                      <strong>{initialsName}</strong>
                      <span>{user.email}</span>
                    </div>
                  </div>

                  <div className="popover-menu">
                    <Link to="/membre/profil">
                      <User size={15} />
                      Mon profil
                    </Link>

                    <Link to="/membre/notifications">
                      <Bell size={15} />
                      Notifications
                    </Link>

                    {switchLinks.map((link) => {
                      const Icon = link.icon

                      return (
                        <Link key={link.to} to={link.to}>
                          <Icon size={15} />
                          {link.label}
                        </Link>
                      )
                    })}

                    <Link to="/">
                      <Sparkles size={15} />
                      Site public
                    </Link>

                    <button
                      type="button"
                      className="danger"
                      onClick={handleLogout}
                    >
                      <LogOut size={15} />
                      Se déconnecter
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
