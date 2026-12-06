import api, { toApiError } from './api'

/** Ejecuta una petición de axios y devuelve el cuerpo; los errores salen ya normalizados (ver toApiError). */
export const call = async (request) => {
  try {
    const response = await request()
    return response.data
  } catch (error) {
    throw toApiError(error)
  }
}

export const get = (url, params, config) => call(() => api.get(url, { params, ...config }))
export const post = (url, data, config) => call(() => api.post(url, data, config))
export const put = (url, data) => call(() => api.put(url, data))
export const patch = (url, data = {}) => call(() => api.patch(url, data))
export const del = (url) => call(() => api.delete(url))
