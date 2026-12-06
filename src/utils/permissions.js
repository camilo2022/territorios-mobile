/** Recursos de los permisos (`recurso.accion`) con su nombre en español, para agrupar la matriz de permisos. */
export const RESOURCE_LABELS = {
  congregations: 'Congregaciones',
  territories: 'Territorios',
  countries: 'Países',
  departments: 'Departamentos',
  cities: 'Ciudades',
  neighborhoods: 'Barrios',
  blocks: 'Manzanas',
  meeting_points: 'Puntos de encuentro',
  outings: 'Salidas',
  records: 'Registros de predicación',
  reports: 'Reportes',
  settings: 'Parámetros',
  notifications: 'Eventos',
  audits: 'Auditoría',
  users: 'Usuarios',
  'authorization.roles': 'Roles',
  'authorization.permissions': 'Permisos',
  'navegation.modules': 'Módulos',
  'navegation.submodules': 'Submódulos del menú',
}

/** Recurso de un permiso: todo menos la última parte ('authorization.roles.all' → 'authorization.roles'). */
export const resourceOf = (name) => name.split('.').slice(0, -1).join('.') || name

/** Agrupa una lista de permisos [{ id, name, title }] por recurso, en el orden de RESOURCE_LABELS. */
export const groupPermissions = (permissions) => {
  const groups = {}
  permissions.forEach((permission) => {
    const key = resourceOf(permission.name)
    groups[key] = groups[key] ?? { key, label: RESOURCE_LABELS[key] ?? key, items: [] }
    groups[key].items.push(permission)
  })
  const order = Object.keys(RESOURCE_LABELS)
  return Object.values(groups).sort((a, b) => {
    const ia = order.indexOf(a.key)
    const ib = order.indexOf(b.key)
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
  })
}
