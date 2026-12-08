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
  '/people': '/people',
  '/groups': '/groups',
  '/kingdom_halls': '/kingdom_halls',
  '/ranks': '/ranks',
  '/assignments': '/assignments',
  '/person_types': '/person_types',
  '/document_types': '/document_types',
  '/marital_statuses': '/marital_statuses',
  '/genders': '/genders',
  '/kinships': '/kinships',
  '/notification_types': '/notification_types',
}

export const resolveRoute = (url) => ROUTES[url] ?? null
