/**
 * Del `url` que guarda el backend en cada submódulo (por ejemplo '/congregations') a la ruta de la app.
 * Las rutas existen tal cual en src/app/(app)/. Si una url no está aquí, esa opción todavía no existe en el celular y el
 * menú muestra "Pronto" en vez de navegar.
 */
export const ROUTES = {
  '/dashboard': '/',
  '/profile': '/profile',
  '/map': '/map',
  // Ya no está en el menú, pero sus pantallas (detalle, crear, editar) siguen existiendo: deja las migas del encabezado
  '/territories': '/territories',
  '/countries': '/countries',
  '/departments': '/departments',
  '/cities': '/cities',
  '/neighborhoods': '/neighborhoods',
  '/congregations': '/congregations',
  '/outings': '/outings',
  '/my_outings': '/my_outings',
  '/meeting_points': '/meeting_points',
  '/records': '/records',
  '/record': '/record',
  '/notifications': '/notifications',
  '/reports': '/reports',
  '/users': '/users',
  '/roles': '/roles',
  '/permissions': '/permissions',
  '/settings': '/settings',
  '/import': '/import',
  '/modules': '/modules',
}

export const resolveRoute = (url) => ROUTES[url] ?? null
