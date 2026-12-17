import { useEffect, useState } from 'react'
import api from '../api/client'

// Charge des données avec une requête GET.
// Retourne { data, meta, loading, error, refetch }.
// Si url est null, rien n'est chargé.
export function useFetch(url) {
  const [data, setData] = useState(null)
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(!!url)
  const [error, setError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0) // augmente pour recharger

  useEffect(() => {
    if (!url) {
      setLoading(false)
      return
    }
    let cancelled = false // évite d'utiliser une vieille réponse
    setLoading(true)
    setError(null)

    api.get(url)
      .then((response) => {
        if (cancelled) return
        setData(response.data)
        setMeta(response.meta || null)
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err)
        setData(null)
        setLoading(false)
      })

    return () => { cancelled = true }
  }, [url, reloadCount])

  function refetch() {
    setReloadCount(reloadCount + 1)
  }

  return { data, meta, loading, error, refetch }
}

// Attend un petit délai avant de mettre à jour la valeur (utile pour la recherche)
export function useDebounce(value, delay = 350) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
