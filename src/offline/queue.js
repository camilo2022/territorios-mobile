import { readJson, writeJson } from '../utils/localStore'
import { isNetworkError } from '../api/api'
import OutingsService from '../services/outings.service'
import RecordsService from '../services/records.service'

/**
 * Cola persistente de registros de predicación que no se pudieron enviar (sin conexión o tiempo agotado).
 *
 * Cada elemento: { id (= client_uuid), outingId, label, payload, createdAt, status: 'pending' | 'failed', error, attempts }
 * - El `client_uuid` viaja en el payload: si el primer envío sí llegó pero la respuesta se perdió, el backend responde
 *   con el registro ya existente (idempotente), así que reenviar es seguro.
 * - Error de red / timeout / 5xx: sigue 'pending' (se reintenta al abrir la app, al volver a primer plano y a mano).
 * - Error 4xx (422, 403, 404…): se marca 'failed' con el mensaje y NO se reintenta solo (hay que descartarlo o reenviarlo a mano).
 */
const KEY = 'offline:queue:v1'

export const loadQueue = async () => (await readJson(KEY, [])) ?? []
export const saveQueue = (items) => writeJson(KEY, items)

export const enqueue = async (item) => {
  const items = await loadQueue()
  if (items.some((entry) => entry.id === item.id)) return items
  const next = [...items, { attempts: 0, status: 'pending', error: null, createdAt: new Date().toISOString(), ...item }]
  await saveQueue(next)
  return next
}

export const discard = async (id) => {
  const next = (await loadQueue()).filter((entry) => entry.id !== id)
  await saveQueue(next)
  return next
}

/** Envía un registro (con salida o suelto). Lanza el error normalizado del servicio. */
export const sendRecord = (item) =>
  item.outingId ? OutingsService.record(item.outingId, item.payload) : RecordsService.store(item.payload)

/**
 * Intenta enviar los pendientes en orden. `includeFailed` (botón "Reintentar" de un fallido) también reenvía los fallidos.
 * Se detiene en el primer error de red (sin conexión no tiene sentido seguir). Devuelve { items, sent, stoppedByNetwork }.
 */
export const flushQueue = async ({ includeFailed = false } = {}) => {
  let items = await loadQueue()
  let sent = 0
  let stoppedByNetwork = false
  for (const entry of [...items]) {
    if (entry.status === 'failed' && !includeFailed) continue
    try {
      await sendRecord(entry)
      items = items.filter((item) => item.id !== entry.id)
      sent += 1
    } catch (error) {
      const status = error?.status
      const message = error?.errors ? Object.values(error.errors).flat()[0] : (error?.error?.message ?? error?.message ?? 'Error desconocido')
      if (isNetworkError(error)) {
        stoppedByNetwork = true
        items = items.map((item) => (item.id === entry.id ? { ...item, attempts: item.attempts + 1, error: message } : item))
        break
      }
      const client = status >= 400 && status < 500 && ![401, 408, 429].includes(status)
      items = items.map((item) =>
        item.id === entry.id ? { ...item, attempts: item.attempts + 1, error: message, status: client ? 'failed' : 'pending' } : item,
      )
    }
    await saveQueue(items)
  }
  await saveQueue(items)
  return { items, sent, stoppedByNetwork }
}
