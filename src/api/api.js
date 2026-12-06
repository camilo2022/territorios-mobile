import axios from 'axios'
import { API_URL } from '../config'
import { getToken } from './token'

/**
 * Cliente de la API. A diferencia de la web (que arma el header en cada servicio con getConfig()), aquí el token
 * se agrega solo en cada petición.
 */
const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: { Accept: 'application/json', 'X-Client': 'territorios-mobile' },
})

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Quien quiere enterarse de que la sesión venció (401) se registra aquí: el AuthContext cierra la sesión
let onUnauthorized = null
export const setOnUnauthorized = (callback) => {
  onUnauthorized = callback
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && getToken()) onUnauthorized?.()
    return Promise.reject(error)
  },
)

/**
 * Convierte el error de axios al mismo formato que usan los servicios del frontend:
 * - 422 de validación: { message, errors: { campo: ['mensaje'] } }
 * - otros errores del backend: { error: { message, error } }
 * - sin respuesta (sin internet o servidor caído): { error: { message, network: true } }
 * - el servidor tardó más que el `timeout`: { error: { message, timeout: true } } (no es "sin conexión")
 * - petición cancelada a propósito (pantalla cerrada): { error: { message, canceled: true } }
 */
export const NETWORK_MESSAGE = 'No hay conexión con el servidor. Revisa tu conexión a internet e inténtalo de nuevo.'
export const TIMEOUT_MESSAGE = 'El servidor está tardando demasiado en responder. Inténtalo de nuevo en unos segundos.'

export const toApiError = (error) => {
  if (error.response?.data && typeof error.response.data === 'object') return { ...error.response.data, status: error.response.status }
  if (error.response) return { status: error.response.status, error: { message: `Error del servidor (${error.response.status}).` } }
  if (error.code === 'ERR_CANCELED' || error.name === 'CanceledError') return { error: { message: 'Petición cancelada.', canceled: true } }
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return { error: { message: TIMEOUT_MESSAGE, timeout: true, network: true } }
  if (!API_URL) return { error: { message: 'Falta configurar la dirección de la API (EXPO_PUBLIC_API_URL).' } }
  return { error: { message: NETWORK_MESSAGE, network: true } }
}

export default api

/** true si el error es de red o de tiempo de espera (no del backend): el registro puede esperar en la cola sin conexión. */
export const isNetworkError = (error) => !!error?.error?.network
