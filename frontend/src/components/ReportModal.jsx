import { useEffect, useState } from 'react'
import { Flag } from 'lucide-react'
import { Alert, Button, Modal, Select, Textarea } from './ui'
import api from '../api/client'
import { useToast } from '../context/ToastContext'

const TYPES = [
  { value: 'VEHICULE_NON_CONFORME', label: 'Véhicule non conforme' },
  { value: 'CONDUCTEUR_ABSENT', label: 'Conducteur absent' },
  { value: 'COMPORTEMENT', label: 'Comportement inapproprié' },
  { value: 'SECURITE', label: 'Problème de sécurité' },
  { value: 'AUTRE', label: 'Autre' },
]

export default function ReportModal({ open, onClose, reservationId, onSubmitted }) {
  const { toast } = useToast()
  const [type, setType] = useState('VEHICULE_NON_CONFORME')
  const [description, setDescription] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setType('VEHICULE_NON_CONFORME')
      setDescription('')
      setError(null)
    }
  }, [open])

  const submit = async (event) => {
    event.preventDefault()
    if (description.trim().length < 10) {
      setError('Décrivez la situation en au moins 10 caractères.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await api.post(`/reservations/${reservationId}/report`, {
        type,
        description: description.trim(),
      })
      toast('Signalement transmis à votre établissement.')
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
      title="Signaler un problème"
      subtitle="Votre établissement examinera ce signalement et vous tiendra informé."
      footer={(
        <>
          <Button variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" form="report-form" variant="danger" loading={submitting} icon={Flag}>
            Envoyer le signalement
          </Button>
        </>
      )}
    >
      <form id="report-form" className="stack" onSubmit={submit}>
        {error ? <Alert tone="danger" title="Signalement impossible">{error}</Alert> : null}
        <Select
          label="Type de problème"
          name="type"
          value={type}
          onChange={(event) => setType(event.target.value)}
          required
        >
          {TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </Select>
        <Textarea
          label="Description"
          name="description"
          rows={5}
          maxLength={3000}
          placeholder="Décrivez les faits, l’heure et toute information utile."
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          hint="10 caractères minimum, 3 000 maximum."
          required
        />
        <Alert tone="info">
          Un signalement abusif peut entraîner des sanctions. Utilisez ce formulaire uniquement en cas de réel problème.
        </Alert>
      </form>
    </Modal>
  )
}
