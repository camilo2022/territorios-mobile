import { get, post } from '../api/call'

/**
 * Reportes dinámicos (ver territorios-backend, App\Services\ReportEngine).
 *   GET  /reports/all              reportes que el usuario puede generar: [{ id, slug, name, description, icon }]
 *   GET  /reports/find/{id}        configuración: columnas (`fields` por grupo) y filtros
 *   POST /reports/{id}/generate    { fields: [claves], filters: {clave: valor}, page, per_page }
 *                                  → { data: [{Etiqueta: {value, style}}], fields, keys, pagination }
 */
export const GENERATE_TIMEOUT = 60000

export default {
  all: (params) => get('/reports/all', params),
  find: (id) => get(`/reports/find/${id}`),
  generate: (id, body) => post(`/reports/${id}/generate`, body, { timeout: GENERATE_TIMEOUT }),
  // Catálogo de un filtro select (la `url` y los `params` que trae la configuración del reporte)
  options: (url, params) => get(url, params),
}
