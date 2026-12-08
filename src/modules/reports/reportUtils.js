/**
 * Funciones puras de los reportes dinámicos (configuración de GET /reports/find/{id}, ver
 * territorios-backend/App/Services/ReportEngine.php).
 */

// Texto de un error del servicio: 422 de negocio { message }, otros { error: { message } }
export const messageOf = (error, fallback) => {
  const detail = Object.values(error?.errors ?? {}).flat()[0]
  return error?.message ?? detail ?? error?.error?.message ?? fallback
}

/** Grupos de columnas como lista: [{ key, label, fields: [{ key, label, default }] }] */
export const columnGroups = (report) =>
  Object.entries(report?.fields ?? {}).map(([key, group]) => ({
    key,
    label: group.label ?? key,
    fields: Object.entries(group.fields ?? {}).map(([fieldKey, field]) => ({ key: fieldKey, label: field.label ?? fieldKey, default: !!field.default })),
  }))

/** Claves de todas las columnas, en el orden en que las define el reporte. */
export const allColumnKeys = (report) => columnGroups(report).flatMap((group) => group.fields.map((field) => field.key))

/** Columnas marcadas por defecto (si ninguna lo está, todas, igual que el backend). */
export const defaultColumnKeys = (report) => {
  const keys = columnGroups(report).flatMap((group) => group.fields.filter((field) => field.default).map((field) => field.key))
  return keys.length ? keys : allColumnKeys(report)
}

/** Ordena las claves elegidas según el orden del reporte (así la tabla sale siempre con el mismo orden). */
export const sortColumns = (report, keys) => {
  const order = allColumnKeys(report)
  return [...keys].sort((a, b) => order.indexOf(a) - order.indexOf(b))
}

/** Filtros como lista, con los obligatorios primero: [{ key, ...definición }] */
export const filterList = (report) => {
  const list = Object.entries(report?.filters ?? {}).map(([key, filter]) => ({ key, ...filter }))
  return [...list.filter((item) => item.required), ...list.filter((item) => !item.required)]
}

// Un select obligatorio es de UNA opción (p. ej. el territorio del historial); los demás aceptan varias
export const isSingleSelect = (filter) => filter.type === 'select' && !!filter.required

/** Valores iniciales de los filtros: el `default` de cada uno (meses sin trabajar = 2…). */
export const initialFilters = (report) =>
  Object.entries(report?.filters ?? {}).reduce((acc, [key, filter]) => {
    if (filter.default !== undefined && filter.default !== null) acc[key] = filter.type === 'select' && !isSingleSelect(filter) ? [].concat(filter.default) : filter.default
    return acc
  }, {})

const isEmpty = (value) => value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)

/** Filtros para el payload: solo los que tienen valor; rango de fechas con al menos un extremo; números como número. */
export const buildFilters = (report, values = {}) =>
  Object.entries(report?.filters ?? {}).reduce((acc, [key, filter]) => {
    const value = values[key]
    if (filter.type === 'date_range') {
      if (value?.from || value?.to) acc[key] = { from: value.from || null, to: value.to || null }
      return acc
    }
    if (filter.type === 'boolean') {
      if (value === true || value === false) acc[key] = value
      return acc
    }
    if (isEmpty(value)) return acc
    if (filter.type === 'number' || filter.type === 'months_without') {
      const number = Number(String(value).replace(',', '.'))
      if (!Number.isNaN(number)) acc[key] = number
      return acc
    }
    acc[key] = value
    return acc
  }, {})

/** Filtros obligatorios que no tienen valor (para avisar antes de pedir el reporte). */
export const missingRequired = (report, values = {}) => filterList(report).filter((filter) => filter.required && isEmpty(values[filter.key]))

/** Cuántos filtros tienen valor. */
export const activeFilterCount = (report, values) => Object.keys(buildFilters(report, values)).length

// Lee 'a.b.c' de un objeto
const readPath = (data, path) => String(path).split('.').reduce((acc, key) => (acc === null || acc === undefined ? undefined : acc[key]), data)

/**
 * Opciones de un select con catálogo: la respuesta puede ser una lista (`data`) o un paginado con la lista bajo su clave en plural (`data.territories`, `data.users`…).
 * La etiqueta une los campos de `option` con " · " (territorio: "T-01 · Virgilio Barco 1").
 */
export const toOptions = (body, filter) => {
  const items = Array.isArray(body?.data) ? body.data : (Object.values(body?.data ?? {}).find(Array.isArray) ?? [])
  const fields = filter.option?.length ? filter.option : ['name']
  return items.map((item) => ({
    value: item.id,
    label:
      fields
        .map((path) => readPath(item, path))
        .filter((value) => value !== undefined && value !== null && value !== '')
        .join(' · ') || String(item.name ?? item.id),
  }))
}
