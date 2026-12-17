import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2, Clock3, Flag, Search, ShieldAlert, ShieldCheck,
} from 'lucide-react'
import {
  Alert, Avatar, Badge, Button, Card, EmptyState, Modal, PageLoader, Pagination, Select,
  StatCard, StatusBadge, Tabs, Textarea,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import InstitutionScopeSelect from '../../components/InstitutionScopeSelect'
import { useFetch, useDebounce } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate, formatDateTime } from '../../utils/format'
import { reportStatusOptions, reportTypeOptions } from '../../utils/labels'

const TABS = [
  { value: 'ALL', label: 'Tous' },
  { value: 'OPEN', label: 'Ouverts' },
  { value: 'UNDER_REVIEW', label: 'En examen' },
  { value: 'RESOLVED', label: 'Résolus' },
  { value: 'REJECTED', label: 'Rejetés' },
]

const TYPE_LABELS = Object.fromEntries(reportTypeOptions.map((option) => [option.value, option.label]))

export default function AdminReports() {
  useDocumentTitle('Signalements')
  const { toast } = useToast()
  const [institution, setInstitution] = useState('')
  const [statut, setStatut] = useState('ALL')
  const [type, setType] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounce(search, 350)

  const [target, setTarget] = useState(null)
  const [form, setForm] = useState({ statut: 'UNDER_REVIEW', decision: '' })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const url = `/admin/reports?statut=${statut}${type ? `&type=${type}` : ''}&q=${encodeURIComponent(q)}${institution ? `&institution_id=${institution}` : ''}&page=${page}&per_page=15`
  const { data, meta, loading, error, refetch } = useFetch(url, [url])
  const reports = Array.isArray(data) ? data : []
  const stats = useMemo(() => meta?.stats || {}, [meta])

  const changeTab = (value) => {
    setStatut(value)
    setPage(1)
  }

  const goPage = (value) => {
    setPage(value)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openModal = (report) => {
    setTarget(report)
    setForm({
      statut: report.statut === 'OPEN' ? 'UNDER_REVIEW' : report.statut,
      decision: report.decision || '',
    })
    setFormError(null)
  }

  const submit = async (event) => {
    event.preventDefault()
    setFormError(null)
    if (['RESOLVED', 'REJECTED'].includes(form.statut) && form.decision.trim().length < 5) {
      setFormError('Une décision d’au moins 5 caractères est requise pour clôturer le signalement.')
      return
    }
    setSaving(true)
    try {
      await api.patch(`/admin/reports/${target.id}`, {
        statut: form.statut,
        decision: form.decision.trim() || null,
      })
      toast('Signalement mis à jour. Les personnes concernées ont été notifiées.')
      setTarget(null)
      refetch()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Signalements"
        text="Traitez les signalements déposés par les membres et documentez chaque décision."
      />

      <div className="stat-grid">
        <StatCard label="Signalements" value={stats.total || 0} icon={Flag} tone="dark" hint="Tous statuts" />
        <StatCard label="Ouverts" value={stats.ouverts || 0} icon={ShieldAlert} tone="amber" hint="À prendre en charge" />
        <StatCard label="En examen" value={stats.en_cours || 0} icon={Clock3} tone="blue" hint="En cours de traitement" />
        <StatCard label="Traités" value={stats.traites || 0} icon={ShieldCheck} tone="green" hint="Résolus ou rejetés" />
      </div>

      <div className="toolbar">
        <div className="toolbar-search">
          <Search size={16} />
          <input
            className="input"
            placeholder="Rechercher un auteur, un trajet ou un contenu…"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
          />
        </div>
        <div className="toolbar-field">
          <Select value={type} onChange={(event) => { setType(event.target.value); setPage(1) }} aria-label="Type de signalement">
            <option value="">Tous les types</option>
            {reportTypeOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </Select>
        </div>
        <InstitutionScopeSelect value={institution} onChange={(value) => { setInstitution(value); setPage(1); setStatut('ALL') }} />
        <div className="toolbar-spacer" />
        <span className="muted tiny">{meta?.total || 0} signalement(s)</span>
      </div>

      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <Tabs tabs={TABS} active={statut} onChange={changeTab} />
      </div>

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger les signalements</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement des signalements…" />
      ) : reports.length === 0 ? (
        <Card>
          <EmptyState
            icon={Flag}
            title="Aucun signalement dans cette catégorie"
            text="Les signalements déposés par les membres apparaîtront ici."
          />
        </Card>
      ) : (
        <>
          <div className="stack">
            {reports.map((report) => (
              <Card className="card-pad" key={report.id}>
                <div className="row-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div className="row" style={{ gap: 12, minWidth: 0 }}>
                    <Avatar
                      size={44}
                      user={{
                        photo: report.auteur_photo,
                        prenom: report.auteur_prenom,
                        nom: report.auteur_nom,
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className="row-wrap" style={{ gap: 8 }}>
                        <strong>{report.auteur_prenom} {report.auteur_nom}</strong>
                        <StatusBadge status={report.statut} />
                        <Badge tone="amber">{TYPE_LABELS[report.type] || report.type}</Badge>
                      </div>
                      <span className="muted small">
                        {report.depart} → {report.destination} · {formatDate(report.date_depart)}
                      </span>
                      {report.institution_nom ? <span className="muted tiny"> · {report.institution_nom}</span> : null}
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => openModal(report)}>Traiter</Button>
                </div>

                <p className="prose" style={{ marginTop: 12, fontSize: 13 }}>
                  {report.description}
                </p>

                <div className="row-wrap muted tiny" style={{ gap: 16, marginTop: 10 }}>
                  <span>Déposé le {formatDateTime(report.created_at)}</span>
                  {report.cible_prenom ? (
                    <span>
                      Cible :{' '}
                      {report.cible_id ? (
                        <Link to={`/admin/membres/${report.cible_id}`}>{report.cible_prenom} {report.cible_nom}</Link>
                      ) : (
                        `${report.cible_prenom} ${report.cible_nom}`
                      )}
                    </span>
                  ) : null}
                  {report.decision ? <span>Décision : {report.decision}</span> : null}
                </div>
              </Card>
            ))}
          </div>
          <Pagination meta={meta} onPage={goPage} />
        </>
      )}

      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title="Traiter le signalement"
        subtitle={target ? `${TYPE_LABELS[target.type] || target.type} · ${target.auteur_prenom} ${target.auteur_nom}` : ''}
        size="sm"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setTarget(null)}>Annuler</Button>
            <Button type="submit" form="report-form" loading={saving} variant="dark" icon={CheckCircle2}>
              Enregistrer
            </Button>
          </>
        )}
      >
        <form id="report-form" className="stack" onSubmit={submit}>
          {formError ? <Alert tone="danger" title="Action impossible">{formError}</Alert> : null}
          <Select
            label="Nouveau statut"
            name="statut"
            value={form.statut}
            onChange={(event) => setForm((current) => ({ ...current, statut: event.target.value }))}
            required
          >
            {reportStatusOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </Select>
          <Textarea
            label="Décision / commentaire"
            name="decision"
            rows={4}
            maxLength={3000}
            value={form.decision}
            onChange={(event) => setForm((current) => ({ ...current, decision: event.target.value }))}
            placeholder="Décrivez les vérifications effectuées et la décision prise…"
            hint={['RESOLVED', 'REJECTED'].includes(form.statut)
              ? 'Obligatoire pour clôturer le signalement (5 caractères minimum).'
              : 'Facultatif pour un changement de statut intermédiaire.'}
          />
          <p className="muted tiny">
            L’auteur, et la personne visée le cas échéant, reçoivent une notification avec cette décision.
          </p>
        </form>
      </Modal>
    </>
  )
}
