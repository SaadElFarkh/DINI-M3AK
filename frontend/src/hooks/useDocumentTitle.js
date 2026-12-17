import { useEffect } from 'react'
import { useSettings } from '../context/SettingsContext'

export function useDocumentTitle(title) {
  const settings = useSettings()
  const name = settings?.platform_name || 'DINI M3AK'
  useEffect(() => {
    document.title = title ? `${title} — ${name}` : `${name} — Covoiturage universitaire`
  }, [title, name])
}
