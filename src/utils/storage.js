import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'

/**
 * Almacenamiento. Hay dos niveles:
 *
 * - **Secretos** (el token de sesión): en el celular van a SecureStore (Keychain en iPhone, Keystore en Android; cifrado y
 *   fuera del alcance de otras apps). En la vista web de desarrollo van en una **cookie** (SameSite=Strict, Secure en
 *   https), no en localStorage ni sessionStorage.
 * - **Preferencias** (tema claro/oscuro): SecureStore en el celular y localStorage en la web.
 *
 * El backend valida el token con el encabezado `Authorization: Bearer`, no con cookies; por eso la cookie de la web solo
 * guarda el valor y la app lo envía en el encabezado (ver api/api.js).
 */
const web = Platform.OS === 'web'
const THIRTY_DAYS = 60 * 60 * 24 * 30

/* ---------- Secretos ---------- */

const readCookie = (name) => {
  const pairs = document.cookie ? document.cookie.split('; ') : []
  const found = pairs.find((pair) => pair.startsWith(`${encodeURIComponent(name)}=`))
  return found ? decodeURIComponent(found.slice(found.indexOf('=') + 1)) : null
}

const writeCookie = (name, value, maxAge) => {
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Strict${secure}`
}

export const getSecret = async (key) => (web ? readCookie(key) : SecureStore.getItemAsync(key))

export const setSecret = async (key, value) => {
  if (web) writeCookie(key, value, THIRTY_DAYS)
  else await SecureStore.setItemAsync(key, value)
}

export const removeSecret = async (key) => {
  if (web) writeCookie(key, '', 0)
  else await SecureStore.deleteItemAsync(key)
}

/* ---------- Preferencias ---------- */

export const getItem = async (key) => (web ? window.localStorage.getItem(key) : SecureStore.getItemAsync(key))

export const setItem = async (key, value) => {
  if (web) window.localStorage.setItem(key, value)
  else await SecureStore.setItemAsync(key, value)
}

export const removeItem = async (key) => {
  if (web) window.localStorage.removeItem(key)
  else await SecureStore.deleteItemAsync(key)
}
