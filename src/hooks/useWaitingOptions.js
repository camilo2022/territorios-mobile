import { useEffect, useState } from 'react'

const WAIT = 6000 // ms que se espera la carga antes de decir que no hay opciones

/**
 * Estado de las opciones de un select: `empty` si todavía no hay ninguna y `waiting` mientras se espera que lleguen
 * (las listas se cargan de la API al abrir el formulario). Pasado un rato sin datos se asume que no hay opciones.
 * Los selects no se abren mientras están vacíos, para no mostrar una hoja sin nada.
 */
const useWaitingOptions = (options) => {
  const empty = options.length === 0
  const [gaveUp, setGaveUp] = useState(false)

  useEffect(() => {
    if (!empty) return
    const timer = setTimeout(() => setGaveUp(true), WAIT)
    return () => clearTimeout(timer)
  }, [empty])

  return { empty, waiting: empty && !gaveUp }
}

export default useWaitingOptions
