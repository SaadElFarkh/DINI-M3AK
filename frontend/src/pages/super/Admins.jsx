import { useMemo, useState } from 'react'
import {
  Building2, Mail, Pencil, Plus, Search, ShieldCheck, UserRound, UserX,
} from 'lucide-react'
import {
  Alert, Avatar, Badge, Button, Card, EmptyState, Input, Modal, PageLoader, Select,
  StatusBadge,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import ReasonModal from '../../components/ReasonModal'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../components/ConfirmDialog'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate } from '../../utils/format'

const EMPTY = {
  nom: '',
  prenom: '',
  email: '',
  telephone: '',
  password: '',
  password_confirmation: '',
  institution_id: '',
}

export default function SuperAdmins() {
  useDocumentTitle('Administrateurs')
  const { toast } = useToast()
  const confirm = useConfirm()
  const { data, loading, error, refetch } = useFetch('/admin/admins')
  const { data: institutionsData } = useFetch('/admin/institutions')
  const admins = Array.isArray(data) ? data : []
  const institutions = Array.isArray(institutionsData) ? institutionsData : []

  const [search, setSearch] = useState('')
  const [institution, setInstitution] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [statusTarget, setStatusTarget] = useState(null)
  const [busy, setBusy] = useState(false)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return admins.filter((admin) => {
      if (institution && String(admin.institution_id) !== String(institution)) return false
      if (!q) return true
      return `${admin.prenom} ${admin.nom} ${admin.email} ${admin.institution_nom || ''}`
        .toLowerCase()
        .includes(q)
    })
  }, [admins, search, institution])

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: undefined }))
  }

  const openCreate = () => {
    setForm(EMPTY)
    setFieldErrors({})
    setFormError(null)
    setOpen(true)
  }

  const submit = async (event) => {
    event.preventDefault()
    setFormError(null)
    setFieldErrors({})

    const errors = {}
    if (form.prenom.trim().length < 2) errors.prenom = 'Indiquez le prénom.'
    if (form.nom.trim().length < 2) errors.nom = 'Indiquez le nom.'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) errors.email = 'Adresse e-mail invalide.'
    if (form.password.length < 8) errors.password = '8 caractères minimum.'
    if (form.password !== form.password_confirmation) {
      errors.password_confirmation = 'Les mots de passe ne correspondent pas.'
    }
    if (!form.institution_id) errors.institution_id = 'Choisissez un établissement.'
    if (Object.keys(errors).length) {
      setFieldErrors(errors)
      return
    }

    setSaving(true)
    try {
      await api.post('/admin/admins', {
        nom: form.nom.trim(),
        prenom: form.prenom.trim(),
        email: form.email.trim(),
        telephone: form.telephone.trim() || null,
        password: form.password,
        password_confirmation: form.password_confirmation,
        institution_id: Number(form.institution_id),
      })
      toast('Compte administrateur créé. Un e-mail de bienvenue lui a été notifié.')
      setOpen(false)
      refetch()
    } catch (err) {
      setFieldErrors(err.fields || {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const activate = async (admin) => {
    const ok = await confirm({
      title: 'Réactiver ce compte ?',
      message: `${admin.prenom} ${admin.nom} pourra à nouveau gérer ${admin.institution_nom}.`,
      confirmLabel: 'Réactiver',
    })
    if (!ok) return
    setBusy(true)
    try {
      await api.patch(`/admin/admins/${admin.id}/status`, { statut: 'ACTIVE', motif: null })
      toast('Compte administrateur réactivé.')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const suspend = async (reason) => {
    if (!statusTarget) return
    setBusy(true)
    try {
      await api.patch(`/admin/admins/${statusTarget.id}/status`, {
        statut: 'SUSPENDED',
        motif: reason || null,
      })
      toast('Compte administrateur suspendu. Ses sessions ont été révoquées.')
      setStatusTarget(null)
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Administrateurs"
        text="Créez et supervisez les comptes qui administrent les établissements."
        actions={<Button icon={Plus} onClick={openCreate}>Nouvel administrateur</Button>}
      />

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Rechercher un administrateur…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="toolbar-field" style={{ minWidth: 210 }}>
          <Select value={institution} onChange={(event) => setInstitution(event.target.value)} aria-label="Établissement">
            <option value="">Tous les établissements</option>
            {institutions.map((item) => (
              <option key={item.id} value={item.id}>{item.nom}</option>
            ))}
          </Select>
        </div>
        <div className="toolbar-spacer" />
        <span className="muted tiny">{filtered.length} administrateur(s)</span>
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger les administrateurs</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement des administrateurs…" />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={ShieldCheck}
            title={admins.length === 0 ? 'Aucun administrateur' : 'Aucun résultat'}
            text={admins.length === 0
              ? 'Créez un compte administrateur pour chaque établissement.'
              : 'Aucun administrateur ne correspond à votre recherche.'}
            action={admins.length === 0
              ? <Button icon={Plus} onClick={openCreate}>Créer un administrateur</Button>
              : <Button variant="outline" onClick={() => { setSearch(''); setInstitution('') }}>Effacer les filtres</Button>}
          />
        </Card>
      ) : (
        <Card>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Administrateur</th>
                  <th>Établissement</th>
                  <th>Actions réalisées</th>
                  <th>Statut</th>
                  <th>Créé le</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((admin) => (
                  <tr key={admin.id}>
                    <td>
                      <div className="cell-user">
                        <Avatar size={36} user={admin} />
                        <div>
                          <strong>{admin.prenom} {admin.nom}</strong>
                          <span>{admin.email}{admin.telephone ? ` · ${admin.telephone}` : ''}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="tiny">{admin.institution_nom || '—'}</div>
                      <div className="tiny muted">{admin.institution_ville || ''}</div>
                    </td>
                    <td className="num">{admin.actions_count || 0}</td>
                    <td><StatusBadge status={admin.account_status} /></td>
                    <td className="tiny">{formatDate(admin.created_at)}</td>
                    <td>
                      <div className="table-actions">
                        {admin.account_status === 'ACTIVE' ? (
                          <button
                            type="button"
                            className="tbtn danger"
                            onClick={() => setStatusTarget(admin)}
                            disabled={busy}
                            title="Suspendre"
                          >
                            <UserX size={14} /> Suspendre
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="tbtn success"
                            onClick={() => activate(admin)}
                            disabled={busy}
                            title="Réactiver"
                          >
                            <UserRound size={14} /> Réactiver
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <p className="muted tiny" style={{ marginTop: 14 }}>
        <Building2 size={12} style={{ verticalAlign: '-2px', marginInlineEnd: 4 }} />
        Un administrateur ne peut gérer que l’établissement auquel il est rattaché.
      </p>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Nouvel administrateur"
        subtitle="Le compte sera actif immédiatement et rattaché à l’établissement choisi."
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
            <Button type="submit" form="admin-form" loading={saving} icon={Plus}>Créer le compte</Button>
          </>
        )}
      >
        <form id="admin-form" className="stack" onSubmit={submit}>
          {formError ? <Alert tone="danger" title="Création impossible">{formError}</Alert> : null}
          <div className="form-row">
            <Input
              label="Prénom"
              name="prenom"
              value={form.prenom}
              onChange={(event) => update('prenom', event.target.value)}
              error={fieldErrors.prenom}
              required
            />
            <Input
              label="Nom"
              name="nom"
              value={form.nom}
              onChange={(event) => update('nom', event.target.value)}
              error={fieldErrors.nom}
              required
            />
          </div>
          <div className="form-row">
            <Input
              label="E-mail"
              name="email"
              type="email"
              icon={Mail}
              value={form.email}
              onChange={(event) => update('email', event.target.value)}
              error={fieldErrors.email}
              required
            />
            <Input
              label="Téléphone"
              name="telephone"
              value={form.telephone}
              onChange={(event) => update('telephone', event.target.value)}
              error={fieldErrors.telephone}
              placeholder="Facultatif"
            />
          </div>
          <Select
            label="Établissement"
            name="institution_id"
            value={form.institution_id}
            onChange={(event) => update('institution_id', event.target.value)}
            error={fieldErrors.institution_id}
            required
          >
            <option value="">Sélectionnez un établissement</option>
            {institutions.map((item) => (
              <option key={item.id} value={item.id}>{item.nom} · {item.ville}</option>
            ))}
          </Select>
          <div className="form-row">
            <Input
              label="Mot de passe"
              name="password"
              type="password"
              value={form.password}
              onChange={(event) => update('password', event.target.value)}
              error={fieldErrors.password}
              hint="8 caractères minimum."
              required
            />
            <Input
              label="Confirmer le mot de passe"
              name="password_confirmation"
              type="password"
              value={form.password_confirmation}
              onChange={(event) => update('password_confirmation', event.target.value)}
              error={fieldErrors.password_confirmation}
              required
            />
          </div>
        </form>
      </Modal>

      <ReasonModal
        open={!!statusTarget}
        onClose={() => setStatusTarget(null)}
        onSubmit={suspend}
        loading={busy}
        title="Suspendre cet administrateur ?"
        message={statusTarget ? `${statusTarget.prenom} ${statusTarget.nom} · ${statusTarget.institution_nom}` : ''}
        label="Motif de la suspension"
        placeholder="Facultatif, mais recommandé pour la traçabilité."
        required={false}
        confirmLabel="Suspendre le compte"
      />
    </>
  )
}
