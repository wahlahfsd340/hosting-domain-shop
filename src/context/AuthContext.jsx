import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, ApiError } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [backendOnline, setBackendOnline] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/auth/me')
      setUser(data.user || null)
      setBackendOnline(true)
      return data.user || null
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null)
        setBackendOnline(true)
        return null
      }
      // Backend not running: the public website must keep working.
      setBackendOnline(false)
      setUser(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const login = useCallback(async (email, password) => {
    const data = await api.post('/auth/login', { email, password })
    setUser(data.user)
    setBackendOnline(true)
    return data.user
  }, [])

  const register = useCallback(async (payload) => {
    const data = await api.post('/auth/register', payload)
    setUser(data.user)
    setBackendOnline(true)
    return data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } finally {
      setUser(null)
    }
  }, [])

  const forgotPassword = useCallback(async (email) => api.post('/auth/forgot-password', { email }), [])
  const resetPassword = useCallback(
    async (token, password, confirmPassword) =>
      api.post('/auth/reset-password', { token, password, confirmPassword }),
    [],
  )

  const value = useMemo(
    () => ({
      user,
      loading,
      backendOnline,
      isAuthenticated: Boolean(user),
      isAdmin: Boolean(user && user.role === 'admin'),
      login,
      register,
      logout,
      refresh,
      forgotPassword,
      resetPassword,
      setUser,
    }),
    [user, loading, backendOnline, login, register, logout, refresh, forgotPassword, resetPassword],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
