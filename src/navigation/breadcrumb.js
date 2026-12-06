import { resolveRoute } from './routes'

/**
 * Ruta de migas de la pantalla actual: [Módulo, Submódulo] según el menú del backend (`navegation`) y la ruta abierta.
 * Se muestra como subtítulo del encabezado ("Administración › Áreas").
 */
export const moduleTrail = (pathname, navegation = []) => {
  if (pathname === '/profile') return ['Perfil']
  if (pathname === '/audit_timeline') return ['Historial de cambios']
  if (pathname.startsWith('/record')) return ['Registro', 'Registrar predicación']
  for (const module of navegation) {
    const submodule = (module.submodules ?? []).find((item) => {
      const route = resolveRoute(item.url)
      return route && route !== '/' && (pathname === route || pathname.startsWith(`${route}/`))
    })
    if (submodule) return [module.name, submodule.name]
  }
  return []
}
