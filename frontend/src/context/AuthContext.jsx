import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => localStorage.getItem('dini_token'))
  const [loading, setLoading] = useState(true)

  const clear = useCallback(() => {
    localStorage.removeItem('dini_token')
    setToken(null)
    setUser(null)
  }, [])

  const refresh = useCallback(async () => {
    const stored = localStorage.getItem('dini_token')
    if (!stored) {
      setLoading(false)
      return null
    }
    try {
      const response = await api.get('/auth/me')
      setUser(response.data)
      setToken(stored)
      return response.data
    } catch {
      clear()
      return null
    } finally {
      setLoading(false)
    }
  }, [clear])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    const onUnauthorized = () => clear()
    window.addEventListener('dini:unauthorized', onUnauthorized)
    return () => window.removeEventListener('dini:unauthorized', onUnauthorized)
  }, [clear])

  const login = useCallback(async (email, password) => {
    const response = await api.post('/auth/login', { email, password })
    localStorage.setItem('dini_token', response.data.token)
    setToken(response.data.token)
    setUser(response.data.user)
    return response.data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // token deja invalide
    }
    clear()
  }, [clear])

  const hasRole = useCallback(
    (...roles) => {
      if (!user) return false
      return roles.some((role) => user.roles?.includes(role))
    },
    [user],
  )

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: !!user,
      isAdmin: hasRole('ADMIN'),
      isDriver: hasRole('CONDUCTOR') && !!user?.is_driver_verified,
      hasRole,
      login,
      logout,
      refresh,
      setUser,
      clear,
      homePath: hasRole('ADMIN') ? '/admin' : (user?.is_driver_verified ? '/conducteur' : '/membre'),
    }),
    [user, token, loading, hasRole, login, logout, refresh, clear],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth doit etre utilise dans AuthProvider')
  return context
}
