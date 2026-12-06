import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { isNetworkError } from '../api/api'
import { discard, enqueue, flushQueue, loadQueue, sendRecord } from '../offline/queue'
import { useToast } from './ToastContext'

/**
 * Modo sin conexión: estado de la cola de registros pendientes (offline/queue.js).
 *
 * - `submit(item)`: intenta enviar el registro; si falla por red o tiempo agotado lo deja en la cola y devuelve
 *   `{ queued: true }`; los errores 4xx se lanzan para mostrarlos en el formulario (no se encolan).
 * - `flush()`: reintenta los pendientes. Se llama sola al abrir la app, al volver a primer plano y desde el botón manual.
 * - `syncedAt` cambia cuando se envió algo, para que las pantallas recarguen sus datos.
 */
const OfflineContext = createContext(null)

export const OfflineProvider = ({ children }) => {
  const toast = useToast()
  const [items, setItems] = useState([])
  const [flushing, setFlushing] = useState(false)
  const [syncedAt, setSyncedAt] = useState(0)
  const busy = useRef(false)

  const flush = useCallback(
    async ({ includeFailed = false, silent = false } = {}) => {
      if (busy.current) return null
      busy.current = true
      setFlushing(true)
      try {
        const result = await flushQueue({ includeFailed })
        setItems(result.items)
        if (result.sent > 0) {
          setSyncedAt(Date.now())
          toast.success(result.sent === 1 ? 'Se envió 1 registro pendiente' : `Se enviaron ${result.sent} registros pendientes`)
        } else if (!silent && result.stoppedByNetwork) {
          toast.warning('Sigue sin conexión con el servidor')
        }
        return result
      } finally {
        busy.current = false
        setFlushing(false)
      }
    },
    [toast],
  )

  // Al abrir la app y al volver a primer plano
  useEffect(() => {
    let active = true
    loadQueue().then((list) => {
      if (!active) return
      setItems(list)
      if (list.some((item) => item.status === 'pending')) flush({ silent: true })
    })
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      loadQueue().then((list) => {
        setItems(list)
        if (list.some((item) => item.status === 'pending')) flush({ silent: true })
      })
    })
    return () => {
      active = false
      subscription.remove()
    }
  }, [flush])

  const submit = useCallback(async (item) => {
    try {
      const response = await sendRecord(item)
      setSyncedAt(Date.now())
      return { queued: false, response }
    } catch (error) {
      if (!isNetworkError(error)) throw error
      setItems(await enqueue(item))
      return { queued: true }
    }
  }, [])

  const remove = useCallback(async (id) => setItems(await discard(id)), [])

  const value = useMemo(
    () => ({
      items,
      pending: items.filter((item) => item.status === 'pending').length,
      failed: items.filter((item) => item.status === 'failed').length,
      flushing,
      syncedAt,
      flush,
      submit,
      remove,
    }),
    [items, flushing, syncedAt, flush, submit, remove],
  )

  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>
}

export const useOffline = () => useContext(OfflineContext)
