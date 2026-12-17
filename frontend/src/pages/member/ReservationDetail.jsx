import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, CalendarDays, Car, CheckCircle2, Clock, CreditCard, Flag,
  Info, MapPin, MessageSquare, Phone, ShieldCheck, Star, Users, Wallet, XCircle,
} from 'lucide-react'
import {
  Alert, Avatar, Badge, Button, Card, InfoRow, PageLoader, Rating, StatusBadge, Textarea, Modal,
} from '../../components/ui'
import PageHeader from '../../components/PageHeader'
import StatusSteps from '../../components/StatusSteps'
import ReasonModal from '../../components/ReasonModal'
import ReviewModal from '../../components/ReviewModal'
import ReportModal from '../../components/ReportModal'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../components/ConfirmDialog'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'
import { formatDate, formatDateTime, formatTime, isPastTrip, money } from '../../utils/format'

export default function ReservationDetail() {
  const { id } = useParams()
  const { toast } = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()

  const { data: reservation, loading, error, refetch } = useFetch(`/reservations/${id}`, [id])
  useDocumentTitle(reservation ? `Réservation ${reservation.depart} → ${reservation.destination}` : 'Réservation')

  const [cancelOpen, setCancelOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [mismatchOpen, setMismatchOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  if (loading && !reservation) return <PageLoader label="Chargement de votre réservation…" />

  if (error) {
    return (
      <>
        <PageHeader title="Réservation" />
        <div className="error-box">
          <strong>Réservation indisponible</strong>
          <span>{error.message}</span>
          <Button to="/membre/reservations" variant="outline" icon={ArrowLeft}>Retour à mes réservations</Button>
        </div>
      </>
    )
  }

  if (!reservation) return null

  const r = reservation
  const canCancel = ['PENDING', 'ACCEPTED'].includes(r.statut) && r.trip_statut === 'SCHEDULED' && !isPastTrip(r)
  const canReview = r.statut === 'COMPLETED' && !r.review_id
  const canReport = ['ACCEPTED', 'COMPLETED'].includes(r.statut)
  const canConfirmVehicle = ['ACCEPTED', 'COMPLETED'].includes(r.statut)

  const cancel = async (reason) => {
    setBusy(true)
    try {
      await api.patch(`/reservations/${r.id}/cancel`, { raison: reason || null })
      toast('Votre réservation a été annulée.')
      setCancelOpen(false)
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const confirmVehicle = async (statut, vehicleNote = null) => {
    setBusy(true)
    try {
      await api.post(`/reservations/${r.id}/vehicle-confirmation`, { statut, note: vehicleNote })
      toast(statut === 'CONFIRMED' ? 'Merci, le véhicule est confirmé conforme.' : 'Votre signalement a été transmis.')
      setMismatchOpen(false)
      setNote('')
      refetch()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const askConform = async () => {
    const ok = await confirm({
      title: 'Confirmer la conformité du véhicule ?',
      message: 'Le véhicule correspond-il bien à la fiche affichée (marque, modèle, couleur, immatriculation) ?',
      confirmLabel: 'Oui, véhicule conforme',
    })
    if (ok) confirmVehicle('CONFIRMED')
  }

  const statusAlert = (() => {
    if (r.statut === 'PENDING') {
      return { tone: 'warning', title: 'Demande envoyée', text: 'Le conducteur doit accepter votre demande. Vous serez notifié dès sa réponse.', icon: Clock }
    }
    if (r.statut === 'ACCEPTED') {
      return { tone: 'success', title: 'Place confirmée', text: 'Votre place est acceptée. Les coordonnées du conducteur sont désormais disponibles.', icon: CheckCircle2 }
    }
    if (r.statut === 'REJECTED') {
      return { tone: 'danger', title: 'Demande refusée', text: r.cancel_reason || 'Le conducteur n’a pas accepté cette demande.', icon: XCircle }
    }
    if (r.statut === 'CANCELLED') {
      return { tone: 'danger', title: 'Réservation annulée', text: r.cancel_reason || 'Cette réservation a été annulée.', icon: XCircle }
    }
    if (r.statut === 'COMPLETED') {
      return { tone: 'success', title: 'Trajet terminé', text: 'Merci d’avoir voyagé avec DINI M3AK. Vous pouvez évaluer votre conducteur.', icon: CheckCircle2 }
    }
    return null
  })()

  return (
    <>
      <div className="breadcrumb">
        <Link to="/membre/reservations">Mes réservations</Link>
        <span>/</span>
        <span>{r.depart} → {r.destination}</span>
      </div>

      <PageHeader
        title="Détails de la réservation"
        text={`${r.depart} → ${r.destination} · ${formatDate(r.date_depart)}`}
        actions={(
          <>
            <Button to="/membre/reservations" variant="ghost" icon={ArrowLeft}>Retour</Button>
            <Button to={`/membre/trajets/${r.trip_id}`} variant="outline" icon={MapPin}>Voir le trajet</Button>
          </>
        )}
      />

      {statusAlert ? (
        <Alert tone={statusAlert.tone} title={statusAlert.title} icon={statusAlert.icon}>
          {statusAlert.text}
          {r.statut === 'ACCEPTED' && r.conducteur_telephone ? (
            <> Contact conducteur : <strong>{r.conducteur_telephone}</strong>.</>
          ) : null}
        </Alert>
      ) : null}

      <div className="detail-layout" style={{ marginTop: 18 }}>
        <div className="detail-main">
          <section className="detail-hero">
            <div className="trip-route">
              <div className="route-point">
                <span className="route-dot start" />
                <div>
                  <span className="route-label">{r.depart}</span>
                  <small>{r.adresse_depart || 'Point de départ'}</small>
                </div>
              </div>
              <span className="route-line" />
              <div className="route-point">
                <span className="route-dot end" />
                <div>
                  <span className="route-label">{r.destination}</span>
                  <small>{r.adresse_arrivee || 'Point d’arrivée'}</small>
                </div>
              </div>
            </div>
            <div className="detail-hero-meta">
              <span><CalendarDays size={15} /> {formatDate(r.date_depart)}</span>
              <span><Clock size={15} /> Départ {formatTime(r.heure_depart)}</span>
              <span><Users size={15} /> {r.nombre_places} place{Number(r.nombre_places) > 1 ? 's' : ''}</span>
              <span><Wallet size={15} /> {money(r.prix)}</span>
            </div>
          </section>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 18 }}>
              <h2 className="section-title">Suivi de la demande</h2>
              <StatusBadge status={r.statut} />
            </div>
            <StatusSteps status={r.statut} />
          </Card>

          <Card className="card-pad">
            <h2 className="section-title">Informations de la réservation</h2>
            <div className="info-grid" style={{ marginTop: 14 }}>
              <InfoRow label="Établissement" icon={ShieldCheck}>{r.institution_nom}</InfoRow>
              <InfoRow label="Places demandées" icon={Users}>{r.nombre_places}</InfoRow>
              <InfoRow label="Prix par place" icon={Wallet}>{money(r.prix)}</InfoRow>
              <InfoRow label="Statut du trajet" icon={MapPin}><StatusBadge status={r.trip_statut} /></InfoRow>
              <InfoRow label="Demande envoyée le" icon={CalendarDays}>{formatDateTime(r.date_reservation)}</InfoRow>
              <InfoRow label="Décision" icon={Clock}>{r.decided_at ? formatDateTime(r.decided_at) : 'En attente'}</InfoRow>
            </div>
            {r.message ? (
              <div style={{ marginTop: 16 }}>
                <span className="field-label">Votre message au conducteur</span>
                <p className="prose" style={{ marginTop: 4 }}>{r.message}</p>
              </div>
            ) : null}
            {r.cancel_reason ? (
              <div className={`res-banner ${r.statut === 'CANCELLED' || r.statut === 'REJECTED' ? 'danger' : ''}`} style={{ marginTop: 16 }}>
                <strong>Motif : </strong>{r.cancel_reason}
              </div>
            ) : null}
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 16 }}>
              <h2 className="section-title">Conducteur</h2>
              <Link to={`/conducteurs/${r.conducteur_id}`} className="link-arrow tiny">
                Voir le profil <ArrowRight size={12} />
              </Link>
            </div>
            <div className="driver-card">
              <Avatar
                size={56}
                user={{ photo: r.conducteur_photo, prenom: r.conducteur_prenom, nom: r.conducteur_nom }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{r.conducteur_prenom} {r.conducteur_nom}</strong>
                <span>{r.institution_nom} · Conducteur vérifié</span>
                {r.conducteur_telephone ? (
                  <div className="row" style={{ gap: 6, marginTop: 6, fontSize: 12 }}>
                    <Phone size={13} /> {r.conducteur_telephone}
                  </div>
                ) : null}
              </div>
              <Badge tone="green" dot>Vérifié</Badge>
            </div>
            {!r.conducteur_telephone ? (
              <Alert tone="info" title="Coordonnées protégées" icon={ShieldCheck}>
                Le téléphone et l’immatriculation du conducteur sont communiqués dès que votre réservation est acceptée.
              </Alert>
            ) : null}
          </Card>

          <Card className="card-pad">
            <div className="row-between" style={{ marginBottom: 14 }}>
              <h2 className="section-title">Véhicule</h2>
              {r.confirmation_statut ? <StatusBadge status={r.confirmation_statut} /> : null}
            </div>
            <div className="vehicle-box">
              <span className="feature-icon" style={{ width: 42, height: 42, marginBottom: 0 }}>
                <Car size={20} />
              </span>
              <div>
                <strong>{r.marque} {r.modele}</strong>
                <span>{r.couleur || 'Couleur non précisée'}</span>
              </div>
              {r.matricule ? <span className="vehicle-plate">{r.matricule}</span> : <span className="vehicle-plate">Masquée</span>}
            </div>

            {canConfirmVehicle ? (
              <div style={{ marginTop: 16 }}>
                <span className="field-label">Confirmation à l’embarquement</span>
                <p className="muted small" style={{ marginBottom: 10 }}>
                  Vérifiez que le véhicule correspond à la fiche avant de monter à bord.
                </p>
                {r.confirmation_statut ? (
                  <div className={`res-banner ${r.confirmation_statut === 'CONFIRMED' ? 'success' : 'danger'}`}>
                    {r.confirmation_statut === 'CONFIRMED'
                      ? 'Vous avez confirmé que le véhicule était conforme.'
                      : 'Vous avez signalé un véhicule non conforme. Votre établissement examinera ce point.'}
                  </div>
                ) : (
                  <div className="row-wrap">
                    <Button variant="outline" size="sm" icon={CheckCircle2} loading={busy} onClick={askConform}>
                      Véhicule conforme
                    </Button>
                    <Button variant="danger" size="sm" icon={Flag} onClick={() => setMismatchOpen(true)}>
                      Signaler une non-conformité
                    </Button>
                  </div>
                )}
              </div>
            ) : null}
          </Card>
        </div>

        <aside className="detail-side">
          <div className="detail-price-card">
            <span>Montant à régler au conducteur</span>
            <strong>{money(Number(r.prix) * Number(r.nombre_places))}</strong>
            <span>{r.nombre_places} place{Number(r.nombre_places) > 1 ? 's' : ''} · {money(r.prix)} / place</span>
            {canReview ? (
              <Button variant="dark" full icon={Star} onClick={() => setReviewOpen(true)}>
                Évaluer le conducteur
              </Button>
            ) : null}
            {canCancel ? (
              <Button variant="dark" full icon={XCircle} onClick={() => setCancelOpen(true)}>
                Annuler la réservation
              </Button>
            ) : null}
            <Button variant="outline" full to={`/membre/trajets/${r.trip_id}`} icon={MapPin}>
              Consulter le trajet
            </Button>
            {canReport ? (
              <Button variant="ghost" full icon={Flag} onClick={() => setReportOpen(true)}>
                Signaler un problème
              </Button>
            ) : null}
            <p className="detail-price-note">
              <ShieldCheck size={13} /> Aucun paiement en ligne : réglez directement le conducteur.
            </p>
          </div>

          {r.review_id ? (
            <Card className="card-pad">
              <h3 className="section-title" style={{ fontSize: 16 }}>Votre évaluation</h3>
              <div className="row-between" style={{ marginTop: 10 }}>
                <Rating value={r.review_note || 0} showValue size={14} />
                <Badge tone="green">Publiée</Badge>
              </div>
            </Card>
          ) : null}

          <Card className="card-pad">
            <h3 className="section-title" style={{ fontSize: 16 }}>Voyager sereinement</h3>
            <ul className="security-list" style={{ marginTop: 14 }}>
              <li><ShieldCheck size={16} /><span>Conducteur et véhicule vérifiés par l’établissement.</span></li>
              <li><Phone size={16} /><span>Coordonnées partagées uniquement après acceptation.</span></li>
              <li><MessageSquare size={16} /><span>Un signalement est possible depuis cette page.</span></li>
              <li><Star size={16} /><span>Évaluez le trajet une fois terminé.</span></li>
            </ul>
          </Card>

          <Card className="card-pad">
            <h3 className="section-title" style={{ fontSize: 16 }}>Réservation</h3>
            <div className="detail-list" style={{ marginTop: 8 }}>
              <div className="detail-list-item">
                <Info size={15} />
                <div>
                  <strong>Référence</strong>
                  <span>#{r.id}</span>
                </div>
              </div>
              <div className="detail-list-item">
                <CalendarDays size={15} />
                <div>
                  <strong>Créée le</strong>
                  <span>{formatDateTime(r.date_reservation)}</span>
                </div>
              </div>
              <div className="detail-list-item">
                <CreditCard size={15} />
                <div>
                  <strong>Paiement</strong>
                  <span>Direct au conducteur</span>
                </div>
              </div>
            </div>
          </Card>
        </aside>
      </div>

      <ReasonModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onSubmit={cancel}
        loading={busy}
        title="Annuler cette réservation ?"
        message={`${r.depart} → ${r.destination} · ${formatDate(r.date_depart)}`}
        label="Motif d’annulation"
        placeholder="Précisez la raison de votre annulation (facultatif)."
        required={false}
        confirmLabel="Annuler la réservation"
      />

      <ReviewModal
        open={reviewOpen}
        reservation={r}
        onClose={() => setReviewOpen(false)}
        onSubmitted={() => refetch()}
      />

      <ReportModal
        open={reportOpen}
        reservationId={r.id}
        onClose={() => setReportOpen(false)}
        onSubmitted={() => refetch()}
      />

      <Modal
        open={mismatchOpen}
        onClose={() => setMismatchOpen(false)}
        title="Signaler une non-conformité"
        subtitle="Décrivez ce qui ne correspond pas à la fiche véhicule."
        size="sm"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setMismatchOpen(false)}>Annuler</Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={() => confirmVehicle('MISMATCH', note.trim() || null)}
            >
              Envoyer le signalement
            </Button>
          </>
        )}
      >
        <Textarea
          label="Précisions (facultatif)"
          name="note"
          rows={4}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Ex. la plaque d’immatriculation ne correspond pas."
          hint="500 caractères maximum."
        />
      </Modal>

      <div style={{ marginTop: 18 }}>
        <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate('/membre/reservations')}>
          Retour à mes réservations
        </Button>
      </div>
    </>
  )
}
