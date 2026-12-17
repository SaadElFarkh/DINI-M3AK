import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { Select } from './ui'

/**
 * Institution selector shown only to super admins.
 * Admin endpoints accept an `institution_id` query parameter; omitting it
 * gives a global scope. Regular establishment admins never see this field.
 */
export default function InstitutionScopeSelect({
  value,
  onChange,
  label = 'Établissement',
  allowAll = true,
  allLabel = 'Tous les établissements',
}) {
  const { isAdmin } = useAuth()
  const { data } = useFetch(isAdmin ? '/admin/institutions' : null)
  if (!isAdmin) return null
  const institutions = Array.isArray(data) ? data : []

  return (
    <div className="toolbar-field" style={{ minWidth: 210 }}>
      <Select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {allowAll ? <option value="">{allLabel}</option> : <option value="">Choisir un établissement</option>}
        {institutions.map((institution) => (
          <option key={institution.id} value={institution.id}>
            {institution.nom}
          </option>
        ))}
      </Select>
    </div>
  )
}
