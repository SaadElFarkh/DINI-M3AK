import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle, ArrowLeft, CalendarDays, Car, Clock, Info, MapPin, Save, Users, Wallet,
} from 'lucide-react'
import {
  Alert, Button, Card, Input, PageLoader, Select, Textarea,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { todayISO } from '../../utils/format'

const EMPTY = {
  vehicle_id: '',
  depart: '',
  adresse_depart: '',
  destination: '',
  adresse_arrivee: '',
  date_depart: '',
  heure_depart: '',
  date_arrivee: '',
  heure_arrivee: '',
  nombre_places_proposees: 1,
  prix: 0,
  description: '',
  conditions: '',
}

export default function TripForm() {
  const { id } = useParams()
  const edit = Boolean(id)
  useDocumentTitle(edit ? 'Modifier un trajet' : 'Publier un trajet')
  const navigate = useNavigate()
  const { toast } = useToast()

  const { data: vehicles, loading: vehiclesLoading, error: vehiclesError } = useFetch('/vehicles')
  const { data: trip, loading: tripLoading, error: tripError } = useFetch(edit ? `/trips/${id}` : null, [id])

  const [form, setForm] = useState(EMPTY)
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [globalError, setGlobalError] = useState(null)

  const usableVehicles = useMemo(
    () => (vehicles || []).filter((vehicle) => Number(vehicle.actif) === 1),
    [vehicles],
  )
  const verifiedVehicles = useMemo(
    () => usableVehicles.filter((vehicle) => vehicle.statut_verification === 'VERIFIED'),
    [usableVehicles],
  )

  useEffect(() => {
    if (edit && trip) {
      setForm({
        vehicle_id: trip.vehicle_id ? String(trip.vehicle_id) : '',
        depart: trip.depart || '',
        adresse_depart: trip.adresse_depart || '',
        destination: trip.destination || '',
        adresse_arrivee: trip.adresse_arrivee || '',
        date_depart: trip.date_depart ? String(trip.date_depart).slice(0, 10) : '',
        heure_depart: trip.heure_depart ? String(trip.heure_depart).slice(0, 5) : '',
        date_arrivee: trip.date_arrivee ? String(trip.date_arrivee).slice(0, 10) : '',
        heure_arrivee: trip.heure_arrivee ? String(trip.heure_arrivee).slice(0, 5) : '',
        nombre_places_proposees: Number(trip.nombre_places_proposees || 1),
        prix: Number(trip.prix || 0),
        description: trip.description || '',
        conditions: trip.conditions || '',
      })
    } else if (!edit && verifiedVehicles.length && !form.vehicle_id) {
      setForm((current) => ({ ...current, vehicle_id: String(verifiedVehicles[0].id) }))
    }
  }, [edit, trip, verifiedVehicles, form.vehicle_id])

  const selectedVehicle = useMemo(
    () => (vehicles || []).find((vehicle) => String(vehicle.id) === String(form.vehicle_id)),
    [vehicles, form.vehicle_id],
  )
  const maxSeats = selectedVehicle ? Number(selectedVehicle.nombre_places || 9) : 9

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: undefined }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setGlobalError(null)
    setFieldErrors({})

    const localErrors = {}
    if (!form.vehicle_id) localErrors.vehicle_id = 'Choisissez un véhicule.'
    if (form.depart.trim().length < 2) localErrors.depart = 'Indiquez la ville de départ.'
    if (form.destination.trim().length < 2) localErrors.destination = 'Indiquez la ville d’arrivée.'
    if (!form.date_depart) localErrors.date_depart = 'Choisissez une date de départ.'
    if (!form.heure_depart) localErrors.heure_depart = 'Indiquez l’heure de départ.'
    if (Number(form.nombre_places_proposees) < 1) localErrors.nombre_places_proposees = 'Au moins une place.'
    if (Number(form.nombre_places_proposees) > maxSeats) {
      localErrors.nombre_places_proposees = `Ce véhicule ne possède que ${maxSeats} places.`
    }
    if (Object.keys(localErrors).length) {
      setFieldErrors(localErrors)
      return
    }

    setSaving(true)
    const payload = {
      vehicle_id: Number(form.vehicle_id),
      depart: form.depart.trim(),
      adresse_depart: form.adresse_depart.trim() || null,
      destination: form.destination.trim(),
      adresse_arrivee: form.adresse_arrivee.trim() || null,
      date_depart: form.date_depart,
      heure_depart: form.heure_depart,
      date_arrivee: form.date_arrivee || null,
      heure_arrivee: form.heure_arrivee || null,
      nombre_places_proposees: Number(form.nombre_places_proposees),
      prix: Number(form.prix || 0),
      description: form.description.trim() || null,
      conditions: form.conditions.trim() || null,
    }
    try {
      if (edit) {
        await api.put(`/trips/${id}`, payload)
        toast('Trajet mis à jour.')
      } else {
        await api.post('/trips', payload)
        toast('Trajet publié. Les membres de votre établissement peuvent réserver.')
      }
      navigate('/conducteur/trajets')
    } catch (err) {
      setFieldErrors(err.fields || {})
      setGlobalError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (vehiclesLoading && !vehicles) return <PageLoader label="Chargement de vos véhicules…" />

  if (vehiclesError) {
    return (
      <>
        <PageHeader title={edit ? 'Modifier un trajet' : 'Publier un trajet'} />
        <div className="error-box">
          <strong>Impossible de charger vos véhicules</strong>
          <span>{vehiclesError.message}</span>
          <Button to="/conducteur/vehicules" variant="outline">Gérer mes véhicules</Button>
        </div>
      </>
    )
  }

  if (edit && tripLoading && !trip) return <PageLoader label="Chargement du trajet…" />

  if (edit && tripError) {
    return (
      <>
        <PageHeader title="Modifier un trajet" />
        <div className="error-box">
          <strong>Trajet introuvable</strong>
          <span>{tripError.message}</span>
          <Button to="/conducteur/trajets" variant="outline" icon={ArrowLeft}>Retour à mes trajets</Button>
        </div>
      </>
    )
  }

  if (edit && trip && trip.statut !== 'SCHEDULED') {
    return (
      <>
        <PageHeader
          title="Modifier un trajet"
          actions={<Button to="/conducteur/trajets" variant="outline" icon={ArrowLeft}>Mes trajets</Button>}
        />
        <Alert tone="warning" title="Trajet non modifiable" icon={AlertTriangle}>
          Seul un trajet planifié peut être modifié. Ce trajet est actuellement
          {' '}<strong>{trip.statut === 'IN_PROGRESS' ? 'en cours' : 'clôturé'}</strong>.
        </Alert>
      </>
    )
  }

  if (!verifiedVehicles.length) {
    return (
      <>
        <PageHeader
          title={edit ? 'Modifier un trajet' : 'Publier un trajet'}
          actions={<Button to="/conducteur/trajets" variant="outline" icon={ArrowLeft}>Mes trajets</Button>}
        />
        <Alert tone="warning" title="Aucun véhicule vérifié" icon={Car}>
          Pour publier un trajet, vous devez disposer d’un véhicule actif et vérifié par votre établissement.
          {' '}<Link to="/conducteur/vehicules">Ajouter ou gérer mes véhicules</Link>.
        </Alert>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={edit ? 'Modifier le trajet' : 'Publier un trajet'}
        text={edit
          ? 'Les passagers ayant réservé seront notifiés si l’horaire ou l’itinéraire change.'
          : 'Partagez vos places avec les membres de votre établissement.'}
        actions={<Button to="/conducteur/trajets" variant="outline" icon={ArrowLeft}>Mes trajets</Button>}
      />

      {globalError ? <Alert tone="danger" title="Publication impossible">{globalError}</Alert> : null}

      <form className="detail-layout" onSubmit={submit}>
        <div className="detail-main">
          <Card className="card-pad">
            <h2 className="section-title">Itinéraire</h2>
            <p className="muted small" style={{ marginBottom: 16 }}>
              Les villes s’affichent dans la recherche. Les adresses précises aident les passagers à vous rejoindre.
            </p>
            <div className="form-row">
              <Input
                label="Ville de départ"
                name="depart"
                icon={MapPin}
                placeholder="Ex. Casablanca"
                value={form.depart}
                onChange={(event) => update('depart', event.target.value)}
                error={fieldErrors.depart}
                required
              />
              <Input
                label="Ville d’arrivée"
                name="destination"
                icon={MapPin}
                placeholder="Ex. El Jadida"
                value={form.destination}
                onChange={(event) => update('destination', event.target.value)}
                error={fieldErrors.destination}
                required
              />
            </div>
            <div className="form-row">
              <Input
                label="Adresse de départ"
                name="adresse_depart"
                placeholder="Ex. Faculté des sciences, Bd. Mohammed VI"
                value={form.adresse_depart}
                onChange={(event) => update('adresse_depart', event.target.value)}
                error={fieldErrors.adresse_depart}
                hint="Facultatif, mais recommandé."
              />
              <Input
                label="Adresse d’arrivée"
                name="adresse_arrivee"
                placeholder="Ex. Campus universitaire"
                value={form.adresse_arrivee}
                onChange={(event) => update('adresse_arrivee', event.target.value)}
                error={fieldErrors.adresse_arrivee}
                hint="Facultatif."
              />
            </div>
          </Card>

          <Card className="card-pad">
            <h2 className="section-title">Date et horaire</h2>
            <p className="muted small" style={{ marginBottom: 16 }}>
              Le départ doit être dans le futur. Vous pourrez démarrer le trajet depuis votre tableau de bord.
            </p>
            <div className="form-row">
              <Input
                label="Date de départ"
                name="date_depart"
                type="date"
                icon={CalendarDays}
                min={todayISO()}
                value={form.date_depart}
                onChange={(event) => update('date_depart', event.target.value)}
                error={fieldErrors.date_depart}
                required
              />
              <Input
                label="Heure de départ"
                name="heure_depart"
                type="time"
                icon={Clock}
                value={form.heure_depart}
                onChange={(event) => update('heure_depart', event.target.value)}
                error={fieldErrors.heure_depart}
                required
              />
            </div>
            <div className="form-row">
              <Input
                label="Date d’arrivée"
                name="date_arrivee"
                type="date"
                icon={CalendarDays}
                value={form.date_arrivee}
                onChange={(event) => update('date_arrivee', event.target.value)}
                error={fieldErrors.date_arrivee}
                hint="Facultatif, utile pour les longs trajets."
              />
              <Input
                label="Heure d’arrivée"
                name="heure_arrivee"
                type="time"
                icon={Clock}
                value={form.heure_arrivee}
                onChange={(event) => update('heure_arrivee', event.target.value)}
                error={fieldErrors.heure_arrivee}
              />
            </div>
          </Card>

          <Card className="card-pad">
            <h2 className="section-title">Véhicule et places</h2>
            <p className="muted small" style={{ marginBottom: 16 }}>
              Seuls vos véhicules actifs et vérifiés peuvent être utilisés.
            </p>
            <div className="form-row">
              <Select
                label="Véhicule"
                name="vehicle_id"
                value={form.vehicle_id}
                onChange={(event) => update('vehicle_id', event.target.value)}
                error={fieldErrors.vehicle_id}
                required
              >
                <option value="">Sélectionnez un véhicule</option>
                {verifiedVehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.marque} {vehicle.modele} · {vehicle.matricule} · {vehicle.nombre_places} places
                  </option>
                ))}
              </Select>
              <Input
                label="Places proposées"
                name="nombre_places_proposees"
                type="number"
                min={1}
                max={maxSeats}
                icon={Users}
                value={form.nombre_places_proposees}
                onChange={(event) => update('nombre_places_proposees', event.target.value)}
                error={fieldErrors.nombre_places_proposees}
                hint={`Maximum ${maxSeats} place(s) pour ce véhicule.`}
                required
              />
            </div>
            <div className="form-row">
              <Input
                label="Prix par place (MAD)"
                name="prix"
                type="number"
                min={0}
                max={1000}
                step="0.01"
                icon={Wallet}
                value={form.prix}
                onChange={(event) => update('prix', event.target.value)}
                error={fieldErrors.prix}
                hint="Laissez 0 pour un trajet gratuit. Maximum 1 000 MAD."
              />
              <div className="field">
                <span className="field-label">Récapitulatif</span>
                <div className="res-banner" style={{ marginTop: 8 }}>
                  {selectedVehicle
                    ? `${selectedVehicle.marque} ${selectedVehicle.modele} · ${selectedVehicle.couleur}`
                    : 'Aucun véhicule sélectionné'}
                </div>
              </div>
            </div>
          </Card>

          <Card className="card-pad">
            <h2 className="section-title">Informations complémentaires</h2>
            <div className="stack" style={{ marginTop: 14 }}>
              <Textarea
                label="Description du trajet"
                name="description"
                placeholder="Points de rendez-vous, bagages acceptés, pauses prévues…"
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                error={fieldErrors.description}
                rows={4}
              />
              <Textarea
                label="Conditions de voyage"
                name="conditions"
                placeholder="Ex. Non-fumeur, respect des horaires, bagage cabine uniquement…"
                value={form.conditions}
                onChange={(event) => update('conditions', event.target.value)}
                error={fieldErrors.conditions}
                rows={3}
              />
            </div>
          </Card>

          <div className="row-between">
            <Button type="button" variant="ghost" onClick={() => navigate('/conducteur/trajets')}>
              Annuler
            </Button>
            <Button type="submit" icon={Save} loading={saving}>
              {edit ? 'Enregistrer les modifications' : 'Publier le trajet'}
            </Button>
          </div>
        </div>

        <div className="detail-side">
          <Card className="card-pad">
            <div className="row" style={{ gap: 10, marginBottom: 12 }}>
              <span className="stat-icon tone-dark"><Info size={19} /></span>
              <h2 className="section-title" style={{ margin: 0 }}>Bon à savoir</h2>
            </div>
            <div className="detail-list">
              <div className="detail-list-item">
                <Clock size={16} />
                <div>
                  <strong>Départ futur</strong>
                  <span>La date et l’heure doivent être postérieures à maintenant.</span>
                </div>
              </div>
              <div className="detail-list-item">
                <Users size={16} />
                <div>
                  <strong>Capacité du véhicule</strong>
                  <span>Vous ne pouvez pas proposer plus de places que le véhicule n’en possède.</span>
                </div>
              </div>
              <div className="detail-list-item">
                <Wallet size={16} />
                <div>
                  <strong>Participation libre</strong>
                  <span>Le prix est une participation aux frais, plafonnée à 1 000 MAD.</span>
                </div>
              </div>
              <div className="detail-list-item">
                <Car size={16} />
                <div>
                  <strong>Véhicule vérifié</strong>
                  <span>Votre établissement doit avoir validé le véhicule utilisé.</span>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </form>
    </>
  )
}
