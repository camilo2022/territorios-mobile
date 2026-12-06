import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useFocusEffect } from 'expo-router'

/**
 * Estado del "marco" de la app: la acción actual de la pantalla ("Listar Bancos", "Crear Banco"…), que es el título
 * del encabezado y el último tramo de la ruta de migas, como `state.action` en la web.
 *
 * Cada `usePageAction` registra su título mientras su pantalla está enfocada; se muestra el del componente montado más
 * recientemente. Así, al volver de un formulario (otra pantalla o uno abierto dentro de la misma) se recupera el título
 * de la pantalla anterior ("Listar Colores", "Validaciones del teléfono") en vez de quedar el del módulo.
 */
const ChromeContext = createContext(null)

let sequence = 0

export const ChromeProvider = ({ children }) => {
  const [entries, setEntries] = useState([])
  const api = useMemo(
    () => ({
      put: (id, action) =>
        setEntries((list) => {
          const found = list.find((entry) => entry.id === id)
          if (found && found.action === action) return list
          return [...list.filter((entry) => entry.id !== id), { id, action }]
        }),
      update: (id, action) =>
        setEntries((list) => (list.some((entry) => entry.id === id && entry.action !== action) ? list.map((entry) => (entry.id === id ? { id, action } : entry)) : list)),
      remove: (id) => setEntries((list) => (list.some((entry) => entry.id === id) ? list.filter((entry) => entry.id !== id) : list)),
    }),
    [],
  )
  const action = useMemo(() => {
    let top = null
    entries.forEach((entry) => {
      if (!top || entry.id > top.id) top = entry
    })
    return top?.action ?? null
  }, [entries])
  const value = useMemo(() => ({ action, ...api }), [action, api])
  return <ChromeContext.Provider value={value}>{children}</ChromeContext.Provider>
}

export const useChrome = () => useContext(ChromeContext)

/** Fija la acción de la página mientras la pantalla está enfocada: `usePageAction('Listar Bancos')`. */
export const usePageAction = (action) => {
  const { put, update, remove } = useChrome()
  // Orden de montaje: el padre se dibuja antes que lo que abre encima, así el más nuevo gana
  const [id] = useState(() => ++sequence)
  const text = action ?? null
  const latest = useRef(text)
  // El texto se actualiza aparte para no reordenar al cambiar
  useEffect(() => {
    latest.current = text
    update(id, text)
  }, [id, text, update])
  useFocusEffect(
    useCallback(() => {
      put(id, latest.current)
      return () => remove(id)
    }, [id, put, remove]),
  )
}
