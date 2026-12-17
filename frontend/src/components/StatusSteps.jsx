import { Check, X } from 'lucide-react'

const STEPS = [
  { key: 'PENDING', label: 'Demande envoyée' },
  { key: 'ACCEPTED', label: 'Place acceptée' },
  { key: 'COMPLETED', label: 'Trajet terminé' },
]

export default function StatusSteps({ status }) {
  const cancelled = ['CANCELLED', 'REJECTED'].includes(status)
  if (cancelled) {
    return (
      <div className="status-track">
        <div className="status-step done">
          <span className="status-dot"><Check size={13} /></span>
          <span>Demande envoyée</span>
        </div>
        <div className="status-step current">
          <span className="status-dot"><X size={13} /></span>
          <span>{status === 'REJECTED' ? 'Demande refusée' : 'Réservation annulée'}</span>
        </div>
      </div>
    )
  }
  const index = Math.max(0, STEPS.findIndex((step) => step.key === status))
  return (
    <div className="status-track">
      {STEPS.map((step, i) => (
        <div key={step.key} className={`status-step ${i < index ? 'done' : i === index ? 'current' : ''}`}>
          <span className="status-dot">{i < index ? <Check size={13} /> : i + 1}</span>
          <span>{step.label}</span>
        </div>
      ))}
    </div>
  )
}
