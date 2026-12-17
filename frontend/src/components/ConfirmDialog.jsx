import { createContext, useCallback, useContext, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button, Modal } from './ui'

const ConfirmContext = createContext(null)

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null)

  const confirm = useCallback((options) => {
    return new Promise((resolve) => {
      setState({ ...options, resolve })
    })
  }, [])

  const close = (value) => {
    state?.resolve?.(value)
    setState(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={!!state}
        onClose={() => close(false)}
        title={state?.title || 'Confirmer l’action'}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => close(false)}>{state?.cancelLabel || 'Annuler'}</Button>
            <Button variant={state?.tone === 'danger' ? 'danger' : 'dark'} onClick={() => close(true)}>
              {state?.confirmLabel || 'Confirmer'}
            </Button>
          </>
        }
      >
        <div className="confirm-body">
          <span className={`confirm-icon ${state?.tone === 'danger' ? 'danger' : ''}`}>
            <AlertTriangle size={22} />
          </span>
          <p>{state?.message || 'Cette action est irréversible. Voulez-vous continuer ?'}</p>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  const context = useContext(ConfirmContext)
  if (!context) throw new Error('useConfirm doit être utilisé dans ConfirmProvider')
  return context
}
