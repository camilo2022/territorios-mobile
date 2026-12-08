import { get, patch, post } from '../api/call'

/**
 * Notificaciones ("Eventos") del usuario autenticado (permiso notifications.all):
 *   GET   /notifications/all?per_page=&congregation_id=&only_unread=1  → data.notifications + data.unread + data.meta.pagination
 *   PATCH /notifications/read/{id}                                      → data.notification + data.unread (una ajena responde 404)
 *   POST  /notifications/read_all                                       → data.unread = 0
 * Cada notificación trae `read_at` (null = sin leer), `path` y `model_type`/`model_id` del registro que la originó.
 */
export default {
  all: (params) => get('/notifications/all', params),
  read: (id) => patch(`/notifications/read/${id}`),
  readAll: () => post('/notifications/read_all'),
}
