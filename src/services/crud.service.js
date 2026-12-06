import { del, get, patch, post, put } from '../api/call'

/**
 * Servicio genérico de un recurso. El backend usa las mismas rutas en todos:
 *   GET <base>/all · GET <base>/find/{id} · POST <base>/store · PUT <base>/update/{id}
 *   DELETE <base>/delete/{id} (desactiva) · PATCH <base>/restore/{id} (activa) · GET <base>/audit/{id}
 */
export const createCrudService = (base) => ({
  all: (params) => get(`${base}/all`, params),
  find: (id, params) => get(`${base}/find/${id}`, params),
  store: (data) => post(`${base}/store`, data),
  update: (id, data) => put(`${base}/update/${id}`, data),
  remove: (id) => del(`${base}/delete/${id}`),
  restore: (id) => patch(`${base}/restore/${id}`),
  audit: (id, params) => get(`${base}/audit/${id}`, params),
})
