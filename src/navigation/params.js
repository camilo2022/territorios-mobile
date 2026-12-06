import { useEffect, useState } from 'react'
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router'

/**
 * Rutas sin ids, como el frontend web (que cambia de vista por estado y deja la URL en /areas).
 *
 * En vez de `router.push('/areas/12/children')`, se usa `open(router, '/areas/children', { id: 12 })`: los parámetros se
 * guardan en memoria y la pantalla destino los lee con `useRouteParams()`. La ruta queda fija ("/areas/children") y no
 * deja ids en la dirección. Si la pantalla se abre sin parámetros (por ejemplo al recargar la vista web), vuelve al inicio.
 */
const memory = new Map()

// Los ids llegan como números; antes viajaban por la ruta como texto, y el resto del código ya espera texto
const normalize = (params) =>
  Object.fromEntries(Object.entries(params).map(([key, value]) => [key, typeof value === 'number' ? String(value) : value]))

/** Abre `path` pasando `params` por memoria. `method`: 'push' (por defecto), 'replace' o 'navigate'. */
export const open = (router, path, params = {}, method = 'push') => {
  memory.set(path, normalize(params))
  router[method](path)
}

/**
 * Parámetros de la pantalla actual: los que dejó `open` más los de expo-router (por ejemplo `resource`).
 *
 * Se toman UNA vez, al montar la pantalla, con la ruta que tenía en ese momento. `usePathname()` es la ruta enfocada de
 * toda la app, no la de esta pantalla: antes, al volver (Atrás, flecha o tras guardar una edición) la pantalla que se
 * cerraba leía los parámetros de la anterior, no encontraba su `id` y mandaba al Inicio; y la lista de abajo recibía
 * los parámetros del historial o del formulario que se abría encima.
 */
export const useRouteParams = (required = []) => {
  const router = useRouter()
  const pathname = usePathname()
  const local = useLocalSearchParams()
  const [own] = useState(() => memory.get(pathname) ?? {})
  const params = { ...local, ...own }
  const [missing] = useState(() => required.some((key) => params[key] === undefined || params[key] === null || params[key] === ''))

  useEffect(() => {
    if (missing) router.replace('/')
  }, [missing, router])

  return params
}
