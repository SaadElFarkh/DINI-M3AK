import { Activity } from 'lucide-react'
import { formatDateTime } from '../utils/format'
import { auditMeta } from '../utils/labels'
import { Badge } from './ui'

/**
 * Audit trail list shared by admin and super-admin screens.
 * Rows follow the admin_actions table shape.
 */
export default function AuditTrail({ rows = [], showInstitution = false, compact = false }) {
  if (!rows.length) {
    return <p className="muted small">Aucune action enregistrée pour le moment.</p>
  }
  return (
    <div>
      {rows.map((row) => {
        const meta = auditMeta(row.action)
        return (
          <div className="audit-row" key={row.id}>
            <span className="audit-icon"><Activity size={15} /></span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="row" style={{ gap: 8 }}>
                <strong>{meta.label}</strong>
                <Badge tone={meta.tone}>{row.action}</Badge>
              </div>
              <span>
                {row.admin_prenom} {row.admin_nom}
                {showInstitution && row.institution_nom ? ` · ${row.institution_nom}` : ''}
                {row.entity_type ? ` · ${row.entity_type}${row.entity_id ? ` #${row.entity_id}` : ''}` : ''}
              </span>
              {row.details && !compact ? <p className="muted tiny" style={{ marginTop: 3 }}>{row.details}</p> : null}
            </div>
            <time>{formatDateTime(row.created_at)}</time>
          </div>
        )
      })}
    </div>
  )
}
