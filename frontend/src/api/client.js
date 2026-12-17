import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('dini_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status || 0
    const payload = error.response?.data?.error
    const normalized = new Error(
      payload?.message || (status === 0 ? 'Connexion au serveur impossible.' : 'Une erreur est survenue.'),
    )
    normalized.status = status
    normalized.code = payload?.code || 'NETWORK_ERROR'
    normalized.fields = payload?.fields || null
    if (status === 401 && localStorage.getItem('dini_token')) {
      window.dispatchEvent(new CustomEvent('dini:unauthorized'))
    }
    return Promise.reject(normalized)
  },
)

export function errorMessage(error) {
  if (!error) return ''
  return error.message || 'Une erreur est survenue.'
}

export default api
