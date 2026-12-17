import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, X, Star } from 'lucide-react'
import { initials, statusLabels, statusTones } from '../utils/format'

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  to,
  href,
  icon: Icon,
  iconRight: IconRight,
  loading = false,
  full = false,
  className = '',
  type = 'button',
  disabled,
  ...rest
}) {
  const classes = ['btn', `btn-${variant}`, `btn-${size}`, full ? 'btn-full' : '', className]
    .filter(Boolean)
    .join(' ')
  const content = (
    <>
      {loading ? <Loader2 size={17} className="spin" /> : Icon ? <Icon size={17} /> : null}
      {children ? <span>{children}</span> : null}
      {IconRight ? <IconRight size={17} /> : null}
    </>
  )
  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {content}
      </Link>
    )
  }
  if (href) {
    return (
      <a href={href} className={classes} {...rest}>
        {content}
      </a>
    )
  }
  return (
    <button type={type} className={classes} disabled={disabled || loading} {...rest}>
      {content}
    </button>
  )
}

export function IconButton({ label, children, className = '', ...rest }) {
  return (
    <button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} {...rest}>
      {children}
    </button>
  )
}

export function Field({ label, htmlFor, error, hint, required, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      {label ? (
        <label htmlFor={htmlFor} className="field-label">
          {label}
          {required ? <span className="req">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  )
}

export function Input({ label, error, hint, required, id, className = '', icon: Icon, ...rest }) {
  const inputId = id || rest.name
  return (
    <Field label={label} htmlFor={inputId} error={error} hint={hint} required={required} className={className}>
      <div className={Icon ? 'input-wrap has-icon' : 'input-wrap'}>
        {Icon ? <Icon size={17} className="input-icon" /> : null}
        <input id={inputId} className={`input ${error ? 'invalid' : ''}`} {...rest} />
      </div>
    </Field>
  )
}

export function Textarea({ label, error, hint, required, id, className = '', rows = 4, ...rest }) {
  const inputId = id || rest.name
  return (
    <Field label={label} htmlFor={inputId} error={error} hint={hint} required={required} className={className}>
      <textarea id={inputId} rows={rows} className={`input textarea ${error ? 'invalid' : ''}`} {...rest} />
    </Field>
  )
}

export function Select({ label, error, hint, required, id, className = '', children, ...rest }) {
  const inputId = id || rest.name
  return (
    <Field label={label} htmlFor={inputId} error={error} hint={hint} required={required} className={className}>
      <div className="select-wrap">
        <select id={inputId} className={`input select ${error ? 'invalid' : ''}`} {...rest}>
          {children}
        </select>
      </div>
    </Field>
  )
}

export function Checkbox({ label, className = '', ...rest }) {
  return (
    <label className={`check ${className}`}>
      <input type="checkbox" {...rest} />
      <span className="check-box" aria-hidden="true" />
      <span>{label}</span>
    </label>
  )
}

export function Switch({ checked, onChange, label, disabled }) {
  return (
    <label className={`switch ${disabled ? 'disabled' : ''}`}>
      <input type="checkbox" checked={checked} onChange={onChange} disabled={disabled} />
      <span className="switch-track" aria-hidden="true"><span /></span>
      {label ? <span>{label}</span> : null}
    </label>
  )
}

export function Badge({ tone = 'grey', children, dot = false, className = '' }) {
  return (
    <span className={`badge badge-${tone} ${className}`}>
      {dot ? <span className="badge-dot" /> : null}
      {children}
    </span>
  )
}

export function StatusBadge({ status }) {
  if (!status) return null
  return (
    <Badge tone={statusTones[status] || 'grey'} dot>
      {statusLabels[status] || status}
    </Badge>
  )
}

export function Card({ children, className = '', as: Tag = 'div', ...rest }) {
  return (
    <Tag className={`card ${className}`} {...rest}>
      {children}
    </Tag>
  )
}

export function SectionHeading({ eyebrow, title, text, action, level = 2 }) {
  const Tag = `h${level}`
  return (
    <div className="section-heading">
      <div>
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <Tag>{title}</Tag>
        {text ? <p>{text}</p> : null}
      </div>
      {action ? <div className="section-action">{action}</div> : null}
    </div>
  )
}

export function Avatar({ user, src, name, size = 44, className = '' }) {
  const source = src || user?.photo
  const label = name || (user ? `${user.prenom || ''} ${user.nom || ''}` : '')
  const value = user ? initials(user.prenom, user.nom) : initials(label, '')
  return (
    <span className={`avatar ${className}`} style={{ width: size, height: size, fontSize: size * 0.34 }}>
      {source ? <img src={source} alt={label} /> : value}
    </span>
  )
}

export function Rating({ value = 0, count, size = 15, showValue = true }) {
  const rounded = Math.round(Number(value) * 2) / 2
  return (
    <span className="rating" title={`${Number(value || 0).toFixed(1)} / 5`}>
      <span className="rating-stars">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={size}
            className={star <= rounded ? 'star filled' : star - 0.5 === rounded ? 'star half' : 'star'}
            fill={star <= rounded ? 'currentColor' : 'none'}
          />
        ))}
      </span>
      {showValue ? <span className="rating-value">{Number(value || 0).toFixed(1)}</span> : null}
      {count !== undefined && count !== null ? <span className="rating-count">({count})</span> : null}
    </span>
  )
}

export function Spinner({ size = 24, label = 'Chargement…' }) {
  return (
    <span className="spinner" role="status" aria-label={label}>
      <Loader2 size={size} className="spin" />
    </span>
  )
}

export function PageLoader({ label = 'Chargement…' }) {
  return (
    <div className="page-loader">
      <Spinner size={30} label={label} />
      <span>{label}</span>
    </div>
  )
}

export function Skeleton({ height = 16, width = '100%', radius = 8, className = '' }) {
  return <span className={`skeleton ${className}`} style={{ height, width, borderRadius: radius }} />
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="empty-state">
      {Icon ? <span className="empty-icon"><Icon size={26} /></span> : null}
      <h3>{title}</h3>
      {text ? <p>{text}</p> : null}
      {action}
    </div>
  )
}

export function Pagination({ meta, onPage, compact = false }) {
  if (!meta || !meta.total_pages || meta.total_pages <= 1) return null
  const { page, total_pages } = meta
  const pages = []
  const start = Math.max(1, page - 2)
  const end = Math.min(total_pages, page + 2)
  for (let i = start; i <= end; i += 1) pages.push(i)
  return (
    <nav className={`pagination ${compact ? 'compact' : ''}`} aria-label="Pagination">
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>←</button>
      {start > 1 ? <button type="button" onClick={() => onPage(1)}>1</button> : null}
      {start > 2 ? <span className="ellipsis">…</span> : null}
      {pages.map((number) => (
        <button
          key={number}
          type="button"
          className={number === page ? 'active' : ''}
          onClick={() => onPage(number)}
        >
          {number}
        </button>
      ))}
      {end < total_pages - 1 ? <span className="ellipsis">…</span> : null}
      {end < total_pages ? <button type="button" onClick={() => onPage(total_pages)}>{total_pages}</button> : null}
      <button type="button" disabled={page >= total_pages} onClick={() => onPage(page + 1)}>→</button>
    </nav>
  )
}

// Carte de statistique : un titre, un grand nombre, une petite note
export function StatCard({ label, value, hint, to }) {
  const body = (
    <>
      <div className="stat-body">
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        {hint ? <span className="stat-hint">{hint}</span> : null}
      </div>
    </>
  )
  if (to) {
    return <Link to={to} className="stat-card">{body}</Link>
  }
  return <div className="stat-card">{body}</div>
}

export function Tabs({ tabs, active, onChange, className = '' }) {
  return (
    <div className={`tabs ${className}`} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={active === tab.value}
          className={active === tab.value ? 'active' : ''}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
          {tab.count !== undefined ? <span className="tab-count">{tab.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('modal-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('modal-open')
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}>
      <div className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h3>{title}</h3>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <IconButton label="Fermer" onClick={onClose}><X size={18} /></IconButton>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  )
}

export function Alert({ tone = 'info', title, children, icon: Icon }) {
  return (
    <div className={`alert alert-${tone}`}>
      {Icon ? <Icon size={19} /> : null}
      <div>
        {title ? <strong>{title}</strong> : null}
        <div>{children}</div>
      </div>
    </div>
  )
}

export function ProgressBar({ value = 0, max = 100, tone = 'lime', label }) {
  const percent = Math.max(0, Math.min(100, (Number(value) / Number(max || 1)) * 100))
  return (
    <div className="progress">
      {label ? <div className="progress-label"><span>{label}</span><span>{Math.round(percent)}%</span></div> : null}
      <div className="progress-track"><span className={`progress-fill tone-${tone}`} style={{ width: `${percent}%` }} /></div>
    </div>
  )
}

export function InfoRow({ label, children, icon: Icon }) {
  return (
    <div className="info-row">
      {Icon ? <span className="info-icon"><Icon size={16} /></span> : null}
      <span className="info-label">{label}</span>
      <span className="info-value">{children}</span>
    </div>
  )
}

export function CopyButton({ value, label = 'Copier' }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      /* clipboard unavailable */
    }
  }
  return (
    <button type="button" className="copy-btn" onClick={copy} title={label}>
      {label}
    </button>
  )
}
