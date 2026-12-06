import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import AuthService from '../services/auth.service'
import { setOnUnauthorized } from '../api/api'
import { clearToken, loadToken, saveToken } from '../api/token'
import { readJson, writeJson } from '../utils/localStore'

const ACTIVE_KEY = 'active_congregation'

/**
 * Sesión del usuario: token, usuario y menú (`navegation`), tal como los entrega GET /auth/user.
 *
 * status: 'loading' (revisando si hay sesión guardada) · 'signedOut' · 'signedIn'
 */
const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [status, setStatus] = useState('loading')
  const [user, setUser] = useState(null)
  const [navegation, setNavegation] = useState([])
  const [permissions, setPermissions] = useState([])
  // Congregaciones del usuario (sin ninguna = administración global) y la activa (la que se usa al crear y en el mapa)
  const [congregations, setCongregations] = useState([])
  const [activeCongregationId, setActiveCongregationId] = useState(null)
  const [unreadNotifications, setUnreadNotifications] = useState(0)

  const reset = useCallback(async () => {
    await clearToken()
    setUser(null)
    setCongregations([])
    setActiveCongregationId(null)
    setUnreadNotifications(0)
    setNavegation([])
    setPermissions([])
    setStatus('signedOut')
  }, [])

  const loadUser = useCallback(async () => {
    const response = await AuthService.user()
    setUser(response.data.user)
    setNavegation(response.data.navegation ?? [])
    setPermissions(response.data.permissions ?? [])
    const list = response.data.congregations ?? []
    setCongregations(list)
    setUnreadNotifications(response.data.unread_notifications ?? 0)
    const saved = await readJson(ACTIVE_KEY, null)
    setActiveCongregationId(list.some((c) => c.id === saved) ? saved : (list[0]?.id ?? null))
    setStatus('signedIn')
  }, [])

  /** Cambia la congregación activa (solo entre las del usuario; la administración global puede escoger cualquiera o ninguna). */
  const chooseCongregation = useCallback(async (id) => {
    setActiveCongregationId(id ?? null)
    await writeJson(ACTIVE_KEY, id ?? null)
  }, [])

  // Al abrir la app: si hay un token guardado, se valida con el backend
  useEffect(() => {
    setOnUnauthorized(reset)
    const restore = async () => {
      try {
        const token = await loadToken()
        if (!token) return setStatus('signedOut')
        await loadUser()
      } catch {
        await reset()
      }
    }
    restore()
  }, [loadUser, reset])

  const signIn = useCallback(
    async ({ username, password }) => {
      const response = await AuthService.login({ username, password })
      await saveToken(response.data.token)
      try {
        await loadUser()
      } catch (error) {
        await reset()
        throw error
      }
      return response
    },
    [loadUser, reset],
  )

  // El backend borra todos los tokens del usuario; si falla (sin internet), igual se cierra en el celular
  const signOut = useCallback(async () => {
    try {
      await AuthService.logout()
    } catch {
      // la sesión local se cierra de todas formas
    }
    await reset()
  }, [reset])

  // Los permisos llegan como lista de nombres (`recurso.accion`) en GET /auth/user
  const can = useCallback((permission) => permissions.includes(permission), [permissions])

  const isGlobal = status === 'signedIn' && congregations.length === 0
  const value = useMemo(
    () => ({
      status, user, navegation, permissions, can, signIn, signOut, reload: loadUser,
      congregations, isGlobal, activeCongregationId, chooseCongregation, unreadNotifications, setUnreadNotifications,
    }),
    [status, user, navegation, permissions, can, signIn, signOut, loadUser, congregations, isGlobal, activeCongregationId, chooseCongregation, unreadNotifications],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
