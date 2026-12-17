import { createContext, useContext } from 'react'
import { useFetch } from '../hooks/useFetch'

/**
 * Public platform settings, loaded once for the whole application.
 * Returns `null` until the request resolves (or if it fails).
 */
const SettingsContext = createContext(null)

export function SettingsProvider({ children }) {
  const { data } = useFetch('/public/settings')
  return <SettingsContext.Provider value={data}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  return useContext(SettingsContext)
}
