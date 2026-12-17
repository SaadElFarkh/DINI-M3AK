import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle, BadgeCheck, Car, CheckCircle2, Clock3, ImagePlus, PauseCircle,
  Pencil, PlayCircle, Plus, Trash2, Users,
} from 'lucide-react'
import {
  Alert, Badge, Button, Card, EmptyState, Input, Modal, PageLoader, StatusBadge,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../components/ConfirmDialog'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate } from '../../utils/format'

const EMPTY = { marque: '', modele: '', couleur: '', matricule: '', nombre_places: 4 }

export default function DriverVehicles() {
  useDocumentTitle('Mes véhicules')
  const { toast } = useToast()
  const confirm = useConfirm()
  const { data, loading, error, refetch } = useFetch('/vehicles')
  const vehicles = Array.isArray(data) ? data : []

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const createInput = useRef(null)
  const editPhotoInput = useRef(null)
  const photoTarget = useRef(null)

  useEffect(() => {
    if (!open) {
      setEditing(null)
      setForm(EMPTY)
      setFieldErrors({})
      setFormError(null)
    }
  }, [open])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY)
    setFieldErrors({})
    setFormError(null)
    setOpen(true)
  }

  const openEdit = (vehicle) => {
    setEditing(vehicle)
    setForm({
      marque: vehicle.marque || '',
      modele: vehicle.modele || '',
      couleur: vehicle.couleur || '',
      matricule: vehicle.matricule || '',
      nombre_places: Number(vehicle.nombre_places || 1),
    })
    setFieldErrors({})
    setFormError(null)
    setOpen(true)
  }

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: undefined }))
  }

  const payload = () => ({
    marque: form.marque.trim(),
    modele: form.modele.trim(),
    couleur: form.couleur.trim(),
    matricule: form.matricule.trim().toUpperCase(),
    nombre_places: Number(form.nombre_places),
  })

  const submit = async (event) => {
    event.preventDefault()
    setFormError(null)
    setFieldErrors({})

    const errors = {}
    if (form.marque.trim().length < 2) errors.marque = 'Indiquez la marque.'
    if (!form.modele.trim()) errors.modele = 'Indiquez le modèle.'
    if (form.couleur.trim().length < 2) errors.couleur = 'Indiquez la couleur.'
    if (form.matricule.trim().length < 4) errors.matricule = 'Matricule trop court.'
    if (Number(form.nombre_places) < 1 || Number(form.nombre_places) > 9) {
      errors.nombre_places = 'Entre 1 et 9 places.'
    }
    if (Object.keys(errors).length) {
      setFieldErrors(errors)
      return
    }

    setSaving(true)
    try {
      if (editing) {
        await api.put(`/vehicles/${editing.id}`, payload())
        toast('Véhicule mis à jour. Toute modification attend une nouvelle vérification.')
      } else {
        const file = createInput.current?.files?.[0]
        if (file) {
          const body = new FormData()
          Object.entries(payload()).forEach(([key, value]) => body.append(key, value))
          body.append('photo', file)
          await api.post('/vehicles', body)
        } else {
          await api.post('/vehicles', payload())
        }
        toast('Véhicule ajouté. Il doit être vérifié par votre établissement avant de publier un trajet.')
      }
      setOpen(false)
      refetch()
    } catch (err) {
      setFieldErrors(err.fields || {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (vehicle) => {
    setBusyId(vehicle.id)
    try {
      await api.patch(`/vehicles/${vehicle.id}/toggle`)
      toast(Number(vehicle.actif) === 1 ? 'Véhicule désactivé.' : 'Véhicule réactivé.')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (vehicle) => {
    const ok = await confirm({
      title: `Supprimer ${vehicle.marque} ${vehicle.modele} ?`,
      message: 'Si ce véhicule a déjà servi à des trajets, il sera archivé au lieu d’être supprimé.',
      confirmLabel: 'Supprimer le véhicule',
      tone: 'danger',
    })
    if (!ok) return
    setBusyId(vehicle.id)
    try {
      const response = await api.delete(`/vehicles/${vehicle.id}`)
      toast(response?.archived ? 'Véhicule archivé car utilisé par des trajets.' : 'Véhicule supprimé.')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const changePhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    const vehicle = photoTarget.current
    photoTarget.current = null
    if (!file || !vehicle) return
    const body = new FormData()
    body.append('photo', file)
    setBusyId(vehicle.id)
    try {
      await api.post(`/vehicles/${vehicle.id}/photo`, body)
      toast('Photo du véhicule mise à jour.')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const verified = vehicles.filter((vehicle) => vehicle.statut_verification === 'VERIFIED').length
  const pending = vehicles.filter((vehicle) => vehicle.statut_verification !== 'VERIFIED').length
  const active = vehicles.filter((vehicle) => Number(vehicle.actif) === 1).length

  return (
    <>
      <PageHeader
        title="Mes véhicules"
        text="Ajoutez les véhicules que vous utilisez pour vos trajets. Chaque véhicule est vérifié par votre établissement."
        actions={<Button icon={Plus} onClick={openCreate}>Ajouter un véhicule</Button>}
      />

      {error ? (
        <div className="error-box">
          <strong>Impossible de charger vos véhicules</strong>
          <span>{error.message}</span>
          <Button variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      ) : loading && !data ? (
        <PageLoader label="Chargement de vos véhicules…" />
      ) : vehicles.length === 0 ? (
        <Card>
          <EmptyState
            icon={Car}
            title="Aucun véhicule enregistré"
            text="Ajoutez au moins un véhicule et faites-le vérifier pour pouvoir publier des trajets."
            action={<Button icon={Plus} onClick={openCreate}>Ajouter mon premier véhicule</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="row-wrap" style={{ marginBottom: 18, gap: 8 }}>
            <Badge tone="dark" dot>{vehicles.length} véhicule(s)</Badge>
            <Badge tone="green" dot>{verified} vérifié(s)</Badge>
            <Badge tone="amber" dot>{pending} en attente / refusé(s)</Badge>
            <Badge tone="grey" dot>{active} actif(s)</Badge>
          </div>

          <div className="grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {vehicles.map((vehicle) => {
              const verifiedCard = vehicle.statut_verification === 'VERIFIED'
              return (
                <article className="vehicle-card" key={vehicle.id}>
                  <div className="vehicle-photo" style={{ position: 'relative', height: 150, background: 'var(--cream-2)' }}>
                    {vehicle.photo ? (
                      <img src={vehicle.photo} alt={`${vehicle.marque} ${vehicle.modele}`} />
                    ) : (
                      <div className="row" style={{ height: '100%', justifyContent: 'center', color: 'var(--muted-2)' }}>
                        <Car size={40} />
                      </div>
                    )}
                    <StatusBadge status={vehicle.statut_verification} />
                  </div>
                  <div className="vehicle-body">
                    <div className="row-between">
                      <h3>{vehicle.marque} {vehicle.modele}</h3>
                      {Number(vehicle.actif) === 1 ? <Badge tone="green">Actif</Badge> : <Badge tone="grey">Inactif</Badge>}
                    </div>
                    <span className="plate">{vehicle.matricule}</span>
                    <div className="row-wrap muted small" style={{ marginTop: 6, gap: 12 }}>
                      <span><Users size={13} style={{ verticalAlign: '-2px' }} /> {vehicle.nombre_places} places</span>
                      <span>Couleur : {vehicle.couleur}</span>
                      <span>{vehicle.trips_count || 0} trajet(s)</span>
                    </div>
                    <span className="muted tiny">Ajouté le {formatDate(vehicle.created_at)}</span>
                    {vehicle.motif_rejet ? (
                      <div className="res-banner danger" style={{ marginTop: 8 }}>
                        <strong>Motif : </strong>{vehicle.motif_rejet}
                      </div>
                    ) : null}
                    {!verifiedCard && vehicle.statut_verification === 'PENDING' ? (
                      <div className="res-banner warning" style={{ marginTop: 8 }}>
                        <Clock3 size={13} style={{ verticalAlign: '-2px', marginInlineEnd: 5 }} />
                        En attente de vérification par votre établissement.
                      </div>
                    ) : null}
                  </div>
                  <div className="vehicle-foot">
                    <div className="table-actions">
                      <button type="button" className="tbtn" onClick={() => openEdit(vehicle)} disabled={busyId === vehicle.id}>
                        <Pencil size={14} /> Modifier
                      </button>
                      <button type="button" className="tbtn" onClick={() => { photoTarget.current = vehicle; editPhotoInput.current?.click() }} disabled={busyId === vehicle.id}>
                        <ImagePlus size={14} /> Photo
                      </button>
                    </div>
                    <div className="table-actions">
                      <button
                        type="button"
                        className="tbtn"
                        onClick={() => toggle(vehicle)}
                        disabled={busyId === vehicle.id}
                        title={Number(vehicle.actif) === 1 ? 'Désactiver' : 'Réactiver'}
                      >
                        {Number(vehicle.actif) === 1 ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                      </button>
                      <button
                        type="button"
                        className="tbtn danger"
                        onClick={() => remove(vehicle)}
                        disabled={busyId === vehicle.id}
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>

          {verified === 0 ? (
            <Alert tone="warning" title="Aucun véhicule vérifié" icon={AlertTriangle}>
              Vous ne pouvez pas encore publier de trajet. Un administrateur doit vérifier au moins un de vos véhicules.
            </Alert>
          ) : null}
        </>
      )}

      <input
        ref={editPhotoInput}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={changePhoto}
        aria-label="Changer la photo du véhicule"
        style={{ display: 'none' }}
      />

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Modifier le véhicule' : 'Ajouter un véhicule'}
        subtitle={editing ? 'Toute modification peut entraîner une nouvelle vérification.' : 'Ces informations seront contrôlées par votre établissement.'}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
            <Button type="submit" form="vehicle-form" loading={saving} icon={editing ? Pencil : Plus}>
              {editing ? 'Enregistrer' : 'Ajouter le véhicule'}
            </Button>
          </>
        )}
      >
        <form id="vehicle-form" className="stack" onSubmit={submit}>
          {formError ? <Alert tone="danger" title="Enregistrement impossible">{formError}</Alert> : null}
          <div className="form-row">
            <Input
              label="Marque"
              name="marque"
              placeholder="Ex. Dacia"
              value={form.marque}
              onChange={(event) => update('marque', event.target.value)}
              error={fieldErrors.marque}
              required
            />
            <Input
              label="Modèle"
              name="modele"
              placeholder="Ex. Logan"
              value={form.modele}
              onChange={(event) => update('modele', event.target.value)}
              error={fieldErrors.modele}
              required
            />
          </div>
          <div className="form-row">
            <Input
              label="Couleur"
              name="couleur"
              placeholder="Ex. Blanc"
              value={form.couleur}
              onChange={(event) => update('couleur', event.target.value)}
              error={fieldErrors.couleur}
              required
            />
            <Input
              label="Matricule"
              name="matricule"
              placeholder="Ex. 12345-A-6"
              value={form.matricule}
              onChange={(event) => update('matricule', event.target.value.toUpperCase())}
              error={fieldErrors.matricule}
              required
            />
          </div>
          <Input
            label="Nombre de places"
            name="nombre_places"
            type="number"
            min={1}
            max={9}
            value={form.nombre_places}
            onChange={(event) => update('nombre_places', event.target.value)}
            error={fieldErrors.nombre_places}
            hint="Places totales du véhicule, conducteur inclus (1 à 9)."
            required
          />
          {!editing ? (
            <div className="field">
              <label className="field-label" htmlFor="vehicle-photo">Photo du véhicule</label>
              <input
                ref={createInput}
                id="vehicle-photo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="input"
              />
              <p className="field-hint">Facultatif, format JPG ou PNG, 5 Mo maximum.</p>
            </div>
          ) : (
            <p className="muted tiny">
              Pour remplacer la photo, utilisez le bouton « Photo » depuis la carte du véhicule.
            </p>
          )}
        </form>
      </Modal>
    </>
  )
}
