import { get } from '../api/call'
import { isNetworkError } from '../api/api'
import { readJson, removeByPrefix, writeJson } from '../utils/localStore'

/**
 * Caché simple de lecturas para el modo sin conexión: cada GET que pasa por `cachedGet` guarda su última respuesta
 * buena. Si luego falla por red o tiempo de espera, se devuelve la guardada (con `fromCache: true` y `cachedAt`).
 * Los errores del backend (403, 404, 422…) NO caen a la caché: se propagan.
 * Se usa para lo mínimo que hace falta para registrar sin internet (salidas del capitán, territorio, manzanas y mapa).
 */
// v2: las respuestas cambiaron de forma (data.<plural>, data.<singular>); la caché v1 ya no sirve
const PREFIX = 'cache:v2:'

const keyOf = (url, params) => {
  const entries = Object.entries(params ?? {})
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([a], [b]) => a.localeCompare(b))
  return `${PREFIX}${url}?${entries.map(([key, value]) => `${key}=${value}`).join('&')}`
}

export const cachedGet = async (url, params) => {
  const key = keyOf(url, params)
  try {
    const body = await get(url, params)
    writeJson(key, { body, savedAt: new Date().toISOString() })
    return body
  } catch (error) {
    if (isNetworkError(error)) {
      const saved = await readJson(key)
      if (saved?.body) return { ...saved.body, fromCache: true, cachedAt: saved.savedAt }
    }
    throw error
  }
}

/** Lectura directa de la caché (sin red). */
export const readCache = async (url, params) => (await readJson(keyOf(url, params)))?.body ?? null

export const clearCache = () => removeByPrefix(PREFIX)
