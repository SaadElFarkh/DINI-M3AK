import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Alert, Button, Modal, Textarea } from './ui'

/**
 * Generic "give a reason" confirmation modal used for cancellations,
 * refusals and moderation decisions.
 */
export default function ReasonModal({
  open,
  onClose,
  onSubmit,
  title = 'Confirmer l’action',
  message,
  label = 'Motif',
  placeholder = 'Précisez la raison…',
  required = true,
  minLength = 5,
  tone = 'danger',
  confirmLabel = 'Confirmer',
  loading = false,
}) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setReason('')
      setError('')
    }
  }, [open])

  const submit = (event) => {
    event.preventDefault()
    const value = reason.trim()
    if (required && value.length < minLength) {
      setError(`Merci de saisir au moins ${minLength} caractères.`)
      return
    }
    onSubmit(value)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={message}
      size="sm"
      footer={(
        <>
          <Button variant="ghost" onClick={onClose}>Annuler</Button>
          <Button
            type="submit"
            form="reason-form"
            variant={tone === 'danger' ? 'danger' : 'dark'}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      )}
    >
      <form id="reason-form" className="stack" onSubmit={submit}>
        {error ? <Alert tone="danger" icon={AlertTriangle}>{error}</Alert> : null}
        <Textarea
          label={label}
          name="reason"
          rows={4}
          maxLength={500}
          placeholder={placeholder}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value)
            setError('')
          }}
          hint={required ? `${minLength} caractères minimum.` : 'Facultatif.'}
        />
      </form>
    </Modal>
  )
}
