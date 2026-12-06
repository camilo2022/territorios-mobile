import { useCallback, useEffect, useRef, useState } from 'react'
import { useFocusEffect } from 'expo-router'

/**
 * Carga un dato al abrir la pantalla y lo recarga cada vez que la pantalla vuelve a tener el foco (por ejemplo, al
 * volver de un formulario). Devuelve { data, loading, error, reload, refreshing, refresh }.
 * Mientras ya haya datos, una recarga no vuelve a mostrar el estado de carga (solo `refreshing`).
 *
 * @param {Function|null} loader - () => Promise (si es null no carga: espera a tener los parámetros)
 * @param {Array} deps - cuándo cambia el loader (como en useCallback)
 */
const useLoad = (loader, deps = []) => {
  const [state, setState] = useState({ data: null, loading: !!loader, error: null })
  const [refreshing, setRefreshing] = useState(false)
  const request = useRef(0)
  const loaderRef = useRef(loader)
  useEffect(() => {
    loaderRef.current = loader
  })

  const run = useCallback(async () => {
    const current = loaderRef.current
    if (!current) return
    const id = ++request.current
    try {
      const data = await current()
      if (id === request.current) setState({ data, loading: false, error: null })
    } catch (error) {
      if (id !== request.current) return
      const message = error?.error?.message ?? error?.message ?? 'No se pudieron cargar los datos'
      setState((value) => ({ data: value.data, loading: false, error: message }))
    } finally {
      if (id === request.current) setRefreshing(false)
    }
  }, [])

  // Cambió lo que se pide: vuelve a cargar con el estado de carga visible
  const key = JSON.stringify(deps)
  useEffect(() => {
    if (!loaderRef.current) return
    setState((value) => ({ ...value, loading: true, error: null }))
    run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, !!loader])

  // Al volver a la pantalla (después de la primera vez) se refresca en silencio
  const first = useRef(true)
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false
        return
      }
      run()
    }, [run]),
  )

  return {
    ...state,
    refreshing,
    reload: run,
    refresh: () => {
      setRefreshing(true)
      run()
    },
  }
}

export default useLoad
