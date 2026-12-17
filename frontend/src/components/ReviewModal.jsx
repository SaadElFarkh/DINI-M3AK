import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { Alert, Button, Modal, Textarea } from './ui'
import api from '../api/client'
import { useToast } from '../context/ToastContext'
import { formatDate, formatTime, money } from '../utils/format'

/**
 * Passenger rating modal. Expects a completed reservation with
 * at least `id`, `depart`, `destination`, `date_depart`, `heure_depart`,
 * `conducteur_prenom` and `conducteur_nom`.
 */
export default function ReviewModal({ open, onClose, reservation, onSubmitted }) {
  const { toast } = useToast()
  const [note, setNote] = useState(5)
  const [comment, setComment] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setNote(5)
      setComment('')
      setError(null)
    }
  }, [open])

  const submit = async (event) => {
    event.preventDefault()
    if (!reservation) return
    setSubmitting(true)
    setError(null)
    try {
      await api.post(`/reservations/${reservation.id}/review`, {
        note: Number(note),
        commentaire: comment.trim() || null,
      })
      toast('Merci, votre évaluation a été publiée.')
      onSubmitted?.()
      onClose?.()
    } catch (err) {
      setError(err.message)
      toast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Évaluer votre trajet"
      subtitle="Votre avis aide les autres membres à voyager en confiance."
      footer={(
        <>
          <Button variant="ghost" onClick={onClose}>Plus tard</Button>
          <Button type="submit" form="review-form" loading={submitting} icon={Star}>
            Publier mon avis
          </Button>
        </>
      )}
    >
      <form id="review-form" className="stack" onSubmit={submit}>
        {error ? <Alert tone="danger" title="Évaluation impossible">{error}</Alert> : null}
        {reservation ? (
          <div className="booking-summary">
            <div className="row-between">
              <strong>{reservation.depart} → {reservation.destination}</strong>
              <span>{money(reservation.prix)}</span>
            </div>
            <div className="row-between">
              <span>{formatDate(reservation.date_depart)} · {formatTime(reservation.heure_depart)}</span>
              <span>{reservation.conducteur_prenom} {reservation.conducteur_nom}</span>
            </div>
          </div>
        ) : null}

        <div className="field">
          <span className="field-label">Votre note</span>
          <div className="star-picker" role="radiogroup" aria-label="Note sur 5">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={note === value}
                aria-label={`${value} étoile${value > 1 ? 's' : ''}`}
                className={value <= note ? 'on' : ''}
                onClick={() => setNote(value)}
              >
                <Star size={30} fill={value <= note ? 'currentColor' : 'none'} />
              </button>
            ))}
            <span className="muted small" style={{ alignSelf: 'center', marginInlineStart: 8 }}>{note}/5</span>
          </div>
        </div>

        <Textarea
          label="Commentaire"
          name="commentaire"
          rows={4}
          maxLength={1000}
          placeholder="Ponctualité, ambiance, état du véhicule…"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          hint="Facultatif, 1 000 caractères maximum."
        />
      </form>
    </Modal>
  )
}
